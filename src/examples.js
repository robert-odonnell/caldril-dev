export const examples = [
 {name:'Console access', filename:'hello.ts',src:'console.log("Hello from Caldril");',expected:'Hello from Caldril',
 prompt:'Turn off Console access and run the same program again. Can it still print a message?',goal:'Give the program permission to print “Hello from Caldril”. Keep the code as it is.',hint:'Turn on Console access below the code. Then select Compile & run.',off:true,
 retry:'The host starts the program. Which option describes the host?',
 question:'Who grants permission to print?',options:['The TypeScript compiler','The app that runs the program','The program itself'],answer:1,why:'The app that runs your program is its host. It chooses the permissions for each run.'},
 {name:'Type checks',filename:'total.ts',src:'function total(count: number, price: number) {\n  return count * price;\n}\n\nconsole.log(total(3, 7));',expected:'21',
 prompt:'Change 3 to "three" and compile again. The function expects a number.',goal:'Change the order from three items to six. Keep the price at 7 and print the new total.',hint:'Change the first argument in total(3, 7) to 6.',target:'42',
 retry:'Look at the type of the first parameter. What do quotation marks do to 6?',
 question:'What makes the string "6" different from 6 here?',options:['The parameter requires a number','The compiler cannot read digits','Console output accepts only numbers'],answer:0,why:'The parameter type is number. Quotation marks make "6" a string.'},
 {name:'Instruction limit',filename:'sum.ts',src:'let total = 0;\nfor (let i = 1; i <= 10; i += 1) {\n  total += i;\n}\nconsole.log(total);',expected:'55',
 prompt:'Set Instruction limit to 0 and run the code. Can the program start?',goal:'Raise the instruction limit from 0 so the program can add the numbers from 1 to 10 and print 55.',zero:true,hint:'Enter 100000 in Instruction limit. Then select Compile & run.',
 retry:'Think about what the virtual machine counts when it runs a loop.',
 question:'What does the instruction limit measure?',options:['Seconds spent running','The number of lines of TypeScript','Work done by the virtual machine'],answer:2,why:'Each instruction costs one or more units of work. The same program can take more time on a slower computer.'},
 {name:'Promises',filename:'maptrace.ts',src:'const counts = new Map<string, number>();\ncounts.set("north", 12);\n\nconst pending = Promise.resolve(counts);\nconst wider: Promise<ReadonlyMap<string, number | string>> =\n  pending;\n\nawait wider.then(result => console.log(result.get("north")));',expected:'12',
 prompt:'Change the value stored under “north” and run the program. What does it print?',goal:'Store 24 under “north”. Read it back through the promise and print it.',target:'24',hint:'Change 12 to 24 in counts.set. The last line reads the value stored under “north”.',
 retry:'Look at the methods available to result in the callback. Can it call set?',
 question:'What does ReadonlyMap change here?',options:['It copies the entire Map','It lets the callback read the Map without changing it','It converts each value to text'],answer:1,why:'The callback reads the same Map through ReadonlyMap. It can call get, but it cannot call set.'}
];
