import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const URL_IBGE_MUNICIPIOS =
    "https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome";
const CAMINHO_SAIDA = resolve("public/dados/municipios-por-uf.json");

function extrairSiglaUf(municipio) {
    return (
        municipio?.microrregiao?.mesorregiao?.UF?.sigla ??
        municipio?.["regiao-imediata"]?.["regiao-intermediaria"]?.UF?.sigla ??
        null
    );
}

async function gerarArquivoMunicipios() {
    const resposta = await fetch(URL_IBGE_MUNICIPIOS);

    if (!resposta.ok) {
        throw new Error(
            `Falha ao consultar a API do IBGE (HTTP ${resposta.status}).`,
        );
    }

    const listaBruta = await resposta.json();
    if (!Array.isArray(listaBruta)) {
        throw new Error("Resposta inesperada da API do IBGE.");
    }

    const agrupadoPorUf = new Map();

    for (const item of listaBruta) {
        const siglaUf = extrairSiglaUf(item);
        const nomeMunicipio =
            typeof item?.nome === "string" ? item.nome.trim() : "";

        if (!siglaUf || !nomeMunicipio) {
            continue;
        }

        if (!agrupadoPorUf.has(siglaUf)) {
            agrupadoPorUf.set(siglaUf, new Set());
        }

        agrupadoPorUf.get(siglaUf).add(nomeMunicipio);
    }

    const ufsOrdenadas = [...agrupadoPorUf.keys()].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
    );

    const resultadoOrdenado = {};
    let totalMunicipios = 0;

    for (const uf of ufsOrdenadas) {
        const municipiosOrdenados = [...agrupadoPorUf.get(uf)].sort((a, b) =>
            a.localeCompare(b, "pt-BR"),
        );
        resultadoOrdenado[uf] = municipiosOrdenados;
        totalMunicipios += municipiosOrdenados.length;
    }

    await mkdir(dirname(CAMINHO_SAIDA), { recursive: true });
    await writeFile(CAMINHO_SAIDA, JSON.stringify(resultadoOrdenado), "utf-8");

    console.log(
        `Gerado ${CAMINHO_SAIDA} com ${ufsOrdenadas.length} UFs e ${totalMunicipios} municípios.`,
    );
}

gerarArquivoMunicipios().catch((erro) => {
    console.error("Erro ao gerar arquivo de municípios:", erro);
    process.exitCode = 1;
});
