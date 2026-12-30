import fs from "node:fs";
const b = fs.readFileSync("models/golden-1938.glb");
const len = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + len).toString("utf8"));
for (const name of ["cabinet_walnut","dial_glass","knob_pointer"]) {
  const n = j.nodes.find(n => n.name === name);
  const p = j.meshes[n.mesh].primitives[0].attributes.POSITION;
  const a = j.accessors[p];
  console.log(name, "min", a.min, "max", a.max);
}
console.log("node keys of dial_glass", j.nodes.find(n=>n.name==="dial_glass"));
console.log("mat dial", j.materials.find(m=>m.name==="dial_glass_amber"));
