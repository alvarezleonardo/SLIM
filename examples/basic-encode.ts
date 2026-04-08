/**
 * SLIM Basic Encode/Decode Example
 * Author: Leonardo Alvarez
 *
 * Run: npx tsx examples/basic-encode.ts
 */

import { encodeToSlim, decodeSlim } from "@slim-format/core";

const catalog = {
  products: [
    { id: "P001", name: "Laptop Pro 15", price: 1299.99, stock: 42 },
    { id: "P002", name: "Wireless Mouse", price: 29.99, stock: 215 },
    { id: "P003", name: "USB-C Hub 7-in-1", price: 49.99, stock: 88 },
  ],
  currency: "USD",
  lastUpdated: "2026-04-08",
};

// Encode to SLIM
const slim = encodeToSlim(catalog);
const json = JSON.stringify(catalog);

console.log("=== SLIM output ===");
console.log(slim);

console.log("\n=== JSON output ===");
console.log(json);

console.log("\n=== Token savings ===");
console.log(`JSON chars : ${json.length}`);
console.log(`SLIM chars : ${slim.length}`);
console.log(`Reduction  : ${(((json.length - slim.length) / json.length) * 100).toFixed(1)}%`);

// Decode back to verify round-trip
const { value: decoded } = decodeSlim(slim);
console.log("\n=== Round-trip verified ===");
console.log(`Products restored: ${(decoded as typeof catalog).products.length}`);
