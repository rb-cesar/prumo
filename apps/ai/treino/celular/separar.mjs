/**
 * O conversor novo do llama.cpp junta dois pares de pesos do qwen35, empilhando as linhas. O llama.cpp
 * de dentro do plugin do celular é mais antigo e só conhece os pesos separados. Aqui eles voltam a ser
 * dois, sem mudar nenhum número. Quais são as linhas de cada um: `conversion/qwen.py` do llama.cpp.
 */

const MERGES = [
  {
    merged: "attn_qkv_gate",
    parts: ["attn_qkv", "attn_gate"],
    rowsOfParts: (rows, { innerSize }) => [rows - innerSize, innerSize],
  },
  {
    merged: "ssm_beta_alpha",
    parts: ["ssm_beta", "ssm_alpha"],
    // Vale quando o modelo tem tantas cabeças de valor quanto de chave, como o 0.8B (16 e 16).
    rowsOfParts: (_rows, { headCount }) => [headCount, headCount],
  },
];

function splitInTwo(tensor, merge, sizes) {
  const [width, rows] = tensor.dimensions;
  const [firstRows, secondRows] = merge.rowsOfParts(rows, sizes);
  if (firstRows <= 0 || firstRows + secondRows !== rows) {
    throw new Error(`${tensor.name}: ${rows} linhas não batem com os tamanhos do modelo`);
  }
  const cut = (tensor.data.length / rows) * firstRows;
  const part = (partName, partRows, data) => ({
    name: tensor.name.replace(merge.merged, partName),
    dimensions: [width, partRows],
    type: tensor.type,
    data,
  });
  return [
    part(merge.parts[0], firstRows, tensor.data.subarray(0, cut)),
    part(merge.parts[1], secondRows, tensor.data.subarray(cut)),
  ];
}

export function splitMergedTensors(tensors, sizes) {
  return tensors.flatMap((tensor) => {
    const merge = MERGES.find(({ merged }) => tensor.name.includes(`.${merged}.`));
    return merge === undefined ? [tensor] : splitInTwo(tensor, merge, sizes);
  });
}
