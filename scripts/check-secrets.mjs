import { execFileSync,spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
const files=execFileSync("git",["ls-files","--cached","-z"],{encoding:"utf8"}).split("\0").filter(Boolean);
const rules=[
  ["private key",/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/],
  ["GitHub token",/\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ["AWS access key",/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["Slack token",/\bxox[baprs]-[A-Za-z0-9-]{20,}\b/],
  ["API secret",/\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["literal credential",/\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*["'][A-Za-z0-9+/=_-]{24,}["']/i],
];
const findings=[];let scanned=0;
for(const file of files){
  if(/(?:^|\/)\.env(?:\.|$)/.test(file)&&!file.endsWith(".example"))findings.push({file,rule:"tracked environment file"});
  if(/\.(?:glb|png|jpe?g|webp|ico|woff2?|mp3|wav|zip|pdf)$/i.test(file))continue;
  const buffer=await readFile(file);if(buffer.includes(0))continue;
  const content=buffer.toString("utf8");scanned++;
  for(const [rule,pattern]of rules)if(pattern.test(content))findings.push({file,rule});
}
let historyCommits=0;
if(process.argv.includes("--history")){
  const revisions=execFileSync("git",["rev-list","--all"],{encoding:"utf8"}).trim().split("\n").filter(Boolean);
  const pattern="-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,}|(AKIA|ASIA)[A-Z0-9]{16}|xox[baprs]-[A-Za-z0-9-]{20,}|sk-(proj-)?[A-Za-z0-9_-]{32,}";
  for(const revision of revisions){
    const result=spawnSync("git",["grep","-I","-l","-E","-e",pattern,revision,"--"],{encoding:"utf8",maxBuffer:10*1024*1024});
    if(result.error||result.status>1)throw result.error||new Error("Git history scan failed");
    for(const file of result.stdout.trim().split("\n").filter(Boolean))findings.push({file,rule:"historical credential pattern"});
    historyCommits++;
  }
}
console.log(JSON.stringify({scannedTextFiles:scanned,historyCommits,findings,scope:"Tracked working-tree text; --history also checks reachable commit text for credential patterns. Binary files and arbitrary/unrecognized secrets are not covered."},null,2));
if(findings.length)process.exitCode=1;
