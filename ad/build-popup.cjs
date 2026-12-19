#!/usr/bin/env node
// Compile a local TypeScript content file to JSON. Never evaluate author code.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const [input,option]=process.argv.slice(2);
if(!input||(option!==undefined&&option!=='--stdout')) {
  throw Error('Usage: node ad/build-popup.cjs path/to/popup.ts [--stdout]');
}
const read=fs.readFileSync(input,'utf8');
if(read.length>16384)throw Error('Authoring file too large');
const ast=ts.createSourceFile(input,read,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
if(ast.parseDiagnostics.length)throw Error('Invalid TypeScript syntax');
const expressions=[];
for(const statement of ast.statements) {
  if(ts.isImportDeclaration(statement)&&statement.importClause?.isTypeOnly) continue;
  if(ts.isExportAssignment(statement)&&!statement.isExportEquals)expressions.push(statement.expression);
  else throw Error('Use one default export and optional type-only imports');
}
if(expressions.length!==1)throw Error('Expected exactly one default export');

function literal(node,depth=0) {
  if(depth>8)throw Error('Authoring data exceeds nesting limit');
  if(ts.isParenthesizedExpression(node)||ts.isAsExpression(node)||ts.isSatisfiesExpression(node))return literal(node.expression,depth+1);
  if(ts.isStringLiteral(node)||ts.isNoSubstitutionTemplateLiteral(node))return node.text;
  if(ts.isNumericLiteral(node))return Number(node.text);
  if(node.kind===ts.SyntaxKind.TrueKeyword)return true;
  if(node.kind===ts.SyntaxKind.FalseKeyword)return false;
  if(ts.isObjectLiteralExpression(node)){
    const obj=Object.create(null);
    for(const entry of node.properties){
      if(!ts.isPropertyAssignment(entry)||!(ts.isIdentifier(entry.name)||ts.isStringLiteral(entry.name)))throw Error('Only named literal properties are allowed');
      const name=entry.name.text;
      if(name==='__proto__'||name==='constructor'||name==='prototype'||Object.hasOwn(obj,name))throw Error('Invalid or duplicate property');
      obj[name]=literal(entry.initializer,depth+1);
    }
    return obj;
  }
  throw Error('Only static string/boolean/number/object values are supported; scripts and expressions are not run');
}
const draft=literal(expressions[0]);
const policy=path.join(__dirname,'..','AvaPromotionPolicy.ts');
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(policy,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
}).outputText,{exports:exportsObject});
const json=JSON.stringify(draft,null,2)+'\n';
if(typeof draft?.enabled!=='boolean'||Buffer.byteLength(json)>exportsObject.promotionManifestLimit)throw Error('Manifest exceeds limits or is missing enabled');
const at=draft.startsAt!==undefined?Date.parse(draft.startsAt):
  draft.expiresAt!==undefined?Date.parse(draft.expiresAt)-1:Date.now();
if(!Number.isFinite(at)||!exportsObject.parsePromotion(JSON.stringify({...draft,enabled:true}),at))throw Error('Manifest or graphic did not pass AvaRoute validation');
if(option==='--stdout')process.stdout.write(json);
else fs.writeFileSync(path.join(__dirname,'popup.json'),json,{encoding:'utf8'});
