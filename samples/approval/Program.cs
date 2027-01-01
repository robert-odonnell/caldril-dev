using Caldril;
using Caldril.Durable;
using Caldril.Durable.Files;
using Caldril.Hosting;

if (args is not ["start" or "approve" or "decline" or "status" or "process", _, _])
{
    Console.Error.WriteLine("Usage: Approval <start|approve|decline|status|process> <run ID> <data directory>");
    return 2;
}

var (command, id, directory) = (args[0], args[1], Path.GetFullPath(args[2]));
var key = new RunKey("example", id);
var runs = new FileRunStore(directory);
var images = new DirectorySnapshotStore(directory);
var modules = new DirectorySnapshotStore(Path.Combine(directory, "modules"));
var worker = new DurableHost(runs, images, new(
    $"approval-{Environment.ProcessId}", TimeSpan.FromSeconds(30), TimeSpan.FromSeconds(5))
    { MultiHost = true }, new ApprovalQueue());
var engine = new CaldrilEngine();
var record = await worker.GetAsync(key);
bool process = command == "process";
const string source = """
    import { approval } from "./host.ts";
    export function main(): number {
        const total = 1234;
        return approval.request(total) ? total : 0;
    }
    """;

if (command == "start" && record == null)
{
    var bytes = await engine.CompileModuleAsync(source, Bind);
    var hash = await modules.PutAsync(key, bytes);
    using var program = engine.LoadModule(bytes, Bind);
    record = await worker.StartAsync(key, program.Bind(Bind, seed: 42),
        new RunLimits
        {
            MaxWaitMs = (long)TimeSpan.FromDays(7).TotalMilliseconds,
            MaxSnapshotAgeMs = (long)TimeSpan.FromDays(3).TotalMilliseconds,
            MaxPauses = 1, MaxAttempts = 3, MaxRecoveryWork = 3_000_000
        }, input: Convert.FromHexString(hash));
}
else if (record == null)
{
    Console.Error.WriteLine("Start this run first.");
    return 2;
}
else if (command is "approve" or "decline")
{
    // The one approval always names wait generation 1. A repeated command reads its receipt.
    var response = new ServiceWriter();
    response.WriteInt32(command == "approve" ? 1 : 0);
    var delivery = await worker.ResumeAsync(key, 1, Reply.Response(response.ToArray()));
    Console.WriteLine(delivery.Status);
    if (delivery.Status == ResumeStatus.Conflict) return 3;
    process = delivery.Status == ResumeStatus.Accepted;
    record = delivery.Run!;
}
if (process && !record.Terminal)
{
    // A worker on this machine can run this step after the first process exits.
    var hash = Convert.ToHexStringLower(Convert.FromBase64String(record.Definition.InputBase64));
    var bytes = await modules.GetAsync(key, hash) ?? throw new IOException("Missing module.");
    if (StoreFormat.Hash(bytes.Span) != hash) throw new IOException("Damaged module.");
    using var program = engine.LoadModule(bytes.ToArray(), Bind);
    record = await worker.ProcessAsync(key, program.Bind(Bind, record.Definition.Seed), record.Generation);
}
Console.WriteLine($"{record.State} at generation {record.Generation}.");
if (record.Result?.Value is { } total) Console.WriteLine($"Approved total = {total}");
if (record.Detail != null) Console.WriteLine(record.Detail);
return record.State is RunState.Waiting or RunState.Finished or RunState.Ready ? 0 : 1;

static void Bind(HostBuilder host) => host.Expose<IApproval>(new Inbox()).Grant("approval:invoke")
    .LimitSteps(500_000).LimitMemory(32.Megabytes()).Timeout(TimeSpan.FromSeconds(10));

[GuestService("approval")]
public interface IApproval
{
    [Invoke(1, Recovery = ServiceRecovery.ReadOnly)] bool Request(int total);
}

public sealed class Inbox : IApproval
{
    // The durable host holds the request for an external answer instead of calling this method.
    public bool Request(int total) => throw new InvalidOperationException("This service uses deferred delivery.");
}

public sealed class ApprovalQueue : DurableServices
{
    public override ValueTask<ServiceDecision> DispatchAsync(Invocation invocation,
        Func<CancellationToken, ValueTask<ServiceAnswer>> invokeBound, CancellationToken cancellationToken)
    {
        // Staging this condition has no external side effects, so ReadOnly is safe.
        // A real queue can deduplicate messages by invocation.Operation.Id.
        if (invocation.Operation is not { Method: 1, Recovery: ServiceRecovery.ReadOnly })
            throw new InvalidOperationException("Unexpected operation.");
        return ValueTask.FromResult<ServiceDecision>(new ServiceDecision.Wait("expense-approval"));
    }
}
