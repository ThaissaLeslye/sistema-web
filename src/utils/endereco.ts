import { normalizarEspacosTexto } from "./normalizadores";

// Lista imutável das 27 Unidades Federativas do Brasil em ordem alfabética de sigla
export const UFS_BRASIL = [
    { sigla: "AC", nome: "Acre" },
    { sigla: "AL", nome: "Alagoas" },
    { sigla: "AM", nome: "Amazonas" },
    { sigla: "AP", nome: "Amapá" },
    { sigla: "BA", nome: "Bahia" },
    { sigla: "CE", nome: "Ceará" },
    { sigla: "DF", nome: "Distrito Federal" },
    { sigla: "ES", nome: "Espírito Santo" },
    { sigla: "GO", nome: "Goiás" },
    { sigla: "MA", nome: "Maranhão" },
    { sigla: "MG", nome: "Minas Gerais" },
    { sigla: "MS", nome: "Mato Grosso do Sul" },
    { sigla: "MT", nome: "Mato Grosso" },
    { sigla: "PA", nome: "Pará" },
    { sigla: "PB", nome: "Paraíba" },
    { sigla: "PE", nome: "Pernambuco" },
    { sigla: "PI", nome: "Piauí" },
    { sigla: "PR", nome: "Paraná" },
    { sigla: "RJ", nome: "Rio de Janeiro" },
    { sigla: "RN", nome: "Rio Grande do Norte" },
    { sigla: "RO", nome: "Rondônia" },
    { sigla: "RR", nome: "Roraima" },
    { sigla: "RS", nome: "Rio Grande do Sul" },
    { sigla: "SC", nome: "Santa Catarina" },
    { sigla: "SE", nome: "Sergipe" },
    { sigla: "SP", nome: "São Paulo" },
    { sigla: "TO", nome: "Tocantins" },
] as const;

export type SiglaUf = (typeof UFS_BRASIL)[number]["sigla"];

// Tipos de logradouro alinhados à grafia real das planilhas ("Rua" por extenso e "Av." abreviado)
export const TIPOS_LOGRADOURO = [
    { valor: "Rua", rotulo: "Rua" },
    { valor: "Av.", rotulo: "Avenida" },
    { valor: "Travessa", rotulo: "Travessa" },
    { valor: "Alameda", rotulo: "Alameda" },
    { valor: "Praça", rotulo: "Praça" },
    { valor: "Rodovia", rotulo: "Rodovia" },
    { valor: "Estrada", rotulo: "Estrada" },
] as const;

export type TipoLogradouro = (typeof TIPOS_LOGRADOURO)[number]["valor"];

export interface PartesEndereco {
    tipoLogradouro: TipoLogradouro;
    logradouro: string;
    numero: string;
    bairro: string;
    cidade: string;
    uf: SiglaUf;
}

// Número de imóvel: de 1 a 6 caracteres alfanuméricos, obrigatoriamente começando por dígito (exclui "S/N" ou "sem número")
const REGEX_NUMERO_ENDERECO = /^\d[A-Za-z0-9]{0,5}$/;

// Type Guard para validar se uma string corresponde a uma sigla de UF brasileira
export function isUfValida(valor: string): valor is SiglaUf {
    const siglaNormalizada = valor.trim().toUpperCase();
    return UFS_BRASIL.some((uf) => uf.sigla === siglaNormalizada);
}

// Type Guard para validar se o tipo de logradouro pertence à lista padronizada
export function isTipoLogradouroValido(valor: string): valor is TipoLogradouro {
    const valorLimpo = valor.trim();
    return TIPOS_LOGRADOURO.some((item) => item.valor === valorLimpo);
}

// Valida o número do endereço conforme regra de domínio (1 a 6 caracteres começando por dígito)
export function validarNumeroEndereco(valor: string): boolean {
    const limpo = valor.trim();
    return REGEX_NUMERO_ENDERECO.test(limpo);
}

// Compõe os campos estruturados em string única no formato "tipo nome número - bairro - cidade UF"
export function comporEndereco(partes: PartesEndereco): string {
    const logradouro = normalizarEspacosTexto(partes.logradouro);
    const numero = partes.numero.trim().toUpperCase();
    const bairro = normalizarEspacosTexto(partes.bairro);
    const cidade = normalizarEspacosTexto(partes.cidade);
    const uf = partes.uf.trim().toUpperCase();

    return `${partes.tipoLogradouro} ${logradouro} ${numero} - ${bairro} - ${cidade} ${uf}`;
}
