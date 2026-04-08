/**
 * SLIM Template with Token Budget Example
 * Author: Leonardo Alvarez
 *
 * Demonstrates how SlimTemplate distributes a token budget across sections,
 * truncating lower-priority content when the budget is exceeded.
 *
 * Run: npx tsx examples/template-budget.ts
 */

import { SlimTemplate } from '@slim-format/core";

const systemPrompt = SlimTemplate.define(`
@template product-analyst
@budget 300

## Context
{{data:context}}

## Products to analyze
{{data:products}}

## User question
{{input:question}}
`);

const products = Array.from({ length: 20 }, (_, i) => ({
  id: `P${String(i + 1).padStart(3, "0")}`,
  name: `Product ${i + 1}`,
  price: parseFloat((Math.random() * 500 + 10).toFixed(2)),
  category: ["electronics", "accessories", "peripherals"][i % 3],
}));

const result = systemPrompt.render({
  data: {
    context: "You are a product analyst for an e-commerce platform.",
    products,
  },
  input: {
    question: "Which products have the highest margin potential?",
  },
});

console.log("=== Rendered template ===");
console.log(result.text);
console.log(`\nToken count : ${result.tokenCount}`);
console.log(`Truncated   : ${result.truncated}`);
