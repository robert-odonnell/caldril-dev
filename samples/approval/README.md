# Approve an expense in a separate process

Use the .NET 10 SDK on Windows x64 or Linux x64 with glibc. Open a terminal in this folder. The first run downloads the packages from NuGet.

```sh
dotnet run -- start expense-42 ./approval-data
dotnet run -- approve expense-42 ./approval-data
dotnet run -- approve expense-42 ./approval-data
dotnet run -- status expense-42 ./approval-data
```

Each command starts a new process. The first saves the program and its state on local disk and exits. The second resumes it and prints `Approved total = 1234`. The third reports `Duplicate` and returns the saved result. The last reads the record.

Use `decline` in place of `approve` with a new run ID to get a total of zero. Changing an existing answer reports `Conflict` and exits with code 3.

The sample trusts whoever runs these commands. In an app, check the caller’s identity and permission to approve each expense. Use local disk on one machine. Keep the same version of the app for both steps.

[Read the durable execution guide](https://caldril.dev/durable) or [browse the SDK examples](https://github.com/robert-odonnell/caldril-embedding/tree/main/examples).
