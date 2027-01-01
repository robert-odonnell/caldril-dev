export const examples = [
 {name:'Console access', filename:'hello.ts',src:'console.log("Hello from Caldril");',expected:'Hello from Caldril',
 prompt:'Turn off Console access and run the same program. What happens when it tries to print?',goal:'Let the program print “Hello from Caldril”. Leave the code unchanged.',hint:'Turn on Console access, then select Compile & run.',off:true,
 retry:'Who decides what this program can do each time it runs?',
 question:'Who gives the program permission to print?',options:['The TypeScript compiler','The app that runs the program','The program itself'],answer:1,why:'The app that runs the program is its host. The host chooses which permissions to give it.'},
 {name:'Type checks',filename:'total.ts',src:'function total(count: number, price: number) {\n  return count * price;\n}\n\nconsole.log(total(3, 7));',expected:'21',
 prompt:'Change 3 to "three" and compile again. Check which type the function expects.',goal:'Change the order from three items to six. Keep the price at 7 and print the total.',hint:'In total(3, 7), replace 3 with 6. Leave out the quotation marks.',target:'42',
 retry:'Look at count: number in the first line. What type does "6" have?',
 question:'Why does total(6, 7) work when total("6", 7) fails?',options:['The function needs a number for the count','The compiler cannot read digits','The console can only print numbers'],answer:0,why:'The quotation marks make "6" a string. The function expects a number for count.'},
 {name:'Instruction limit',filename:'sum.ts',src:'let total = 0;\nfor (let i = 1; i <= 10; i += 1) {\n  total += i;\n}\nconsole.log(total);',expected:'55',
 prompt:'Set Instruction limit to 0 and run the code. How far does the program get?',goal:'Raise the instruction limit so the program can add the numbers 1 to 10 and print 55.',zero:true,hint:'Enter 100000 in Instruction limit. Then select Compile & run.',
 retry:'One line inside a loop can run many times. What does the limit count each time?',
 question:'What does the instruction limit control?',options:['How many seconds the program can run','How many lines of TypeScript you can write','How much work the virtual machine can do'],answer:2,why:'Each instruction costs one or more units of work. A slower computer can take longer to do the same work.'},
 {name:'Promises',filename:'maptrace.ts',src:'const counts = new Map<string, number>();\ncounts.set("north", 12);\n\nconst pending = Promise.resolve(counts);\nconst wider: Promise<ReadonlyMap<string, number | string>> =\n  pending;\n\nawait wider.then(result => console.log(result.get("north")));',expected:'12',
 prompt:'Change 12 to another number in counts.set. Run the code to see which number it prints.',goal:'Store 24 under the key “north”. Print that value when the promise resolves.',target:'24',hint:'Change 12 to 24 in counts.set. The last line looks up “north” and prints its value.',
 retry:'In the last line, result.get reads a value. Can the same code use result.set to change it?',
 question:'What does ReadonlyMap let the function in then do?',options:['Make a copy of the Map','Read the Map without changing it','Turn each value into text'],answer:1,why:'The function can read the same Map with get. ReadonlyMap leaves out methods that change it, such as set.'}
];
