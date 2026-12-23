// Puts a short fingerprint of each css and js file into index.html, so browsers never mix old and new files.
//   node tools/stamp.mjs           update index.html
//   node tools/stamp.mjs --check   only say whether it is up to date
import {readFileSync,writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
const root=new URL("../",import.meta.url),page=new URL("index.html",root);
const before=readFileSync(page,"utf8");
const after=before.replace(/((?:css|js)\/[\w.-]+)\?v=\w+/g,(_,file)=>`${file}?v=${createHash("sha256").update(readFileSync(new URL(file,root))).digest("hex").slice(0,10)}`);
if(before===after)console.log("index.html is up to date");
else if(process.argv.includes("--check")){console.error("index.html is out of date. Run: npm run stamp");process.exit(1)}
else{writeFileSync(page,after);console.log("index.html updated")}
