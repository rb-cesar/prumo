import assert from "node:assert/strict";
import { test } from "node:test";
import { splitMergedTensors } from "./separar.mjs";

/** Tensor de mentira: cada linha tem dois bytes, e o valor deles é o número da linha. */
const tensorWithRows = (name, rows) => ({
  name,
  dimensions: [4, rows],
  type: 8,
  data: Buffer.from(Array.from({ length: rows }, (_, row) => [row, row]).flat()),
});

const sizes = { innerSize: 2, headCount: 3 };

const summary = (tensors) =>
  tensors.map(({ name, dimensions, data }) => ({ name, dimensions, data: [...data] }));

test("separa attn_qkv_gate: as últimas linhas, do tamanho interno, são a porta", () => {
  const merged = tensorWithRows("blk.0.attn_qkv_gate.weight", 5);

  assert.deepEqual(summary(splitMergedTensors([merged], sizes)), [
    { name: "blk.0.attn_qkv.weight", dimensions: [4, 3], data: [0, 0, 1, 1, 2, 2] },
    { name: "blk.0.attn_gate.weight", dimensions: [4, 2], data: [3, 3, 4, 4] },
  ]);
});

test("separa ssm_beta_alpha: primeiro beta, depois alpha", () => {
  const merged = tensorWithRows("blk.12.ssm_beta_alpha.weight", 6);

  assert.deepEqual(summary(splitMergedTensors([merged], sizes)), [
    { name: "blk.12.ssm_beta.weight", dimensions: [4, 3], data: [0, 0, 1, 1, 2, 2] },
    { name: "blk.12.ssm_alpha.weight", dimensions: [4, 3], data: [3, 3, 4, 4, 5, 5] },
  ]);
});

test("os outros tensores passam sem mudança, e o tipo se mantém", () => {
  const other = tensorWithRows("blk.0.ssm_out.weight", 2);
  const split = splitMergedTensors([other, tensorWithRows("blk.0.attn_qkv_gate.weight", 5)], sizes);

  assert.equal(split[0], other);
  assert.deepEqual(
    split.map(({ type }) => type),
    [8, 8, 8],
  );
});

test("para se as linhas não baterem com os tamanhos do modelo", () => {
  const merged = tensorWithRows("blk.0.ssm_beta_alpha.weight", 5);

  assert.throws(() => splitMergedTensors([merged], sizes), /ssm_beta_alpha.*5 linhas/);
});
