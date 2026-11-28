import type { SiglaUf } from "../utils/endereco";

const URL_MUNICIPIOS_POR_UF = "/dados/municipios-por-uf.json";

type MapaMunicipiosPorUf = Readonly<Record<string, readonly string[]>>;

// Cache em memória da requisição para baixar o arquivo estático no máximo uma vez por sessão
let promessaMapaMunicipios: Promise<MapaMunicipiosPorUf> | null = null;

// Type Guard em tempo de execução para validar o JSON estático sem usar coerção 'as'
function ehMapaMunicipiosPorUf(dados: unknown): dados is MapaMunicipiosPorUf {
    if (typeof dados !== "object" || dados === null || Array.isArray(dados)) {
        return false;
    }

    const entradas = Object.entries(dados);
    if (entradas.length === 0) {
        return false;
    }

    return entradas.every(
        ([uf, cidades]) =>
            uf.length === 2 &&
            Array.isArray(cidades) &&
            cidades.every((cidade) => typeof cidade === "string"),
    );
}

async function buscarMapaMunicipios(): Promise<MapaMunicipiosPorUf> {
    const resposta = await fetch(URL_MUNICIPIOS_POR_UF);

    if (!resposta.ok) {
        throw new Error(
            `Não foi possível carregar a lista de municípios (HTTP ${resposta.status}).`,
        );
    }

    const dados: unknown = await resposta.json();

    if (!ehMapaMunicipiosPorUf(dados)) {
        throw new Error("O arquivo de municípios está em um formato inválido.");
    }

    return dados;
}

// Carrega os municípios sob demanda a partir do JSON estático e retorna apenas os da UF selecionada
export async function carregarMunicipiosPorUf(
    uf: SiglaUf,
): Promise<readonly string[]> {
    if (promessaMapaMunicipios === null) {
        promessaMapaMunicipios = buscarMapaMunicipios().catch(
            (erro: unknown) => {
                // Limpa o cache em caso de falha para permitir nova tentativa do usuário
                promessaMapaMunicipios = null;
                throw erro;
            },
        );
    }

    const mapa = await promessaMapaMunicipios;
    const municipios = mapa[uf];

    if (!municipios) {
        throw new Error(
            `Não foram encontrados municípios cadastrados para a UF "${uf}".`,
        );
    }

    return municipios;
}
