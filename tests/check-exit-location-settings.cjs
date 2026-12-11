const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../VpnWorkspace.tsx');
const ast = ts.createSourceFile(filename, fs.readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let found = 0;
function visit(node) {
  if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === 'SharedSettings') {
    found++;
    const appearance = node.openingElement.attributes.properties.find(n => n.name?.getText(ast) === 'appearanceExtras').getText(ast);
    const connection = node.children.map(n => n.getText(ast)).join('');
    assert.match(appearance, /ava-home-map-toggle/);
    assert.doesNotMatch(appearance, /ava-vpn-exit-location-toggle/);
    assert.match(connection, /ava-vpn-exit-location-toggle[\s\S]*value=\{exitLocation\} onValueChange=\{changeExitLocation\}/);
  }
  ts.forEachChild(node, visit);
}
visit(ast);
assert.equal(found, 1);
console.log('Exit location is in Connection; background map stays in Appearance.');
