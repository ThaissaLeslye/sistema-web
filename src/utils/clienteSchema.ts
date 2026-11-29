import { z } from "zod";
import type {
    Agencia,
    Cliente,
    EstadoCivilPessoaFisica,
    NovoClienteInput,
} from "../types/banking";
import { validarCpfCnpj } from "./documentos";
import {
    comporEndereco,
    isTipoLogradouroValido,
    isUfValida,
    validarNumeroEndereco,
} from "./endereco";
import { normalizarTextoBusca } from "./filtrosClientes";
import {
    derivarTipoPessoa,
    extrairDigitos,
    isEstadoCivilPfValido,
    normalizarData,
    normalizarEspacosTexto,
    normalizarNumero,
    normalizarTextoVazio,
} from "./normalizadores";

export interface ParametrosEsquemaCliente {
    clientesExistentes: readonly Cliente[];
    agenciasDisponiveis: readonly Agencia[];
    municipiosDaUf: readonly string[];
}

const LIMITE_CARACTERES_NOME = 100;
const LIMITE_CARACTERES_LOGRADOURO = 100;
const LIMITE_CARACTERES_EMAIL = 254;
const ANO_MINIMO_DATA = 1900;

const REGEX_CONTEM_ALFANUMERICO = /[\p{L}0-9]/u;

// PF: apenas letras Unicode (com acentos), apóstrofo (' ou ’), hífen e espaços
const REGEX_TEXTO_PF = /^[\p{L}'’ -]+$/u;

// PJ: letras Unicode, números, espaços e símbolos comerciais comuns
const REGEX_TEXTO_PJ = /^[\p{L}0-9&.,\-/'’()+ºª: ]+$/u;

// Verifica presença de ao menos uma letra Unicode
const REGEX_CONTEM_LETRA = /\p{L}/u;

// RG de PF: dígitos, ponto e hífen, permitindo 'X' (maiúsculo ou minúsculo) apenas no final
const REGEX_RG_PF = /^[0-9.-]+[X]?$/i;

// Verifica se a data informada é posterior ao dia atual no horário local
function ehDataFutura(data: Date): boolean {
    const hoje = new Date();
    const limiteHoje = new Date(
        hoje.getFullYear(),
        hoje.getMonth(),
        hoje.getDate(),
        23,
        59,
        59,
        999,
    );
    return data.getTime() > limiteHoje.getTime();
}

// Valida nome ou nome social de Pessoa Física (letras, apóstrofo, hífen, limite de 100 chars e mínimo de palavras)
function validarTextoPessoaFisica(
    valorBruto: string,
    minimoPalavras: number,
    rotuloCampo: string,
): string | null {
    const texto = normalizarEspacosTexto(valorBruto);

    if (texto.length > LIMITE_CARACTERES_NOME) {
        return `${rotuloCampo} deve ter no máximo ${LIMITE_CARACTERES_NOME} caracteres.`;
    }

    if (!REGEX_TEXTO_PF.test(texto)) {
        return `${rotuloCampo} deve conter apenas letras, espaços, hífen ou apóstrofo.`;
    }

    const palavrasValidas = texto
        .split(" ")
        .filter((parte) => REGEX_CONTEM_LETRA.test(parte));

    if (palavrasValidas.length < minimoPalavras) {
        return minimoPalavras > 1
            ? `${rotuloCampo} deve conter ao menos duas palavras (nome e sobrenome).`
            : `${rotuloCampo} deve conter ao menos uma palavra válida.`;
    }

    return null;
}

// Valida razão social ou nome fantasia de Pessoa Jurídica (aceita números e símbolos comuns, exigindo ao menos 1 letra)
function validarTextoPessoaJuridica(
    valorBruto: string,
    rotuloCampo: string,
): string | null {
    const texto = normalizarEspacosTexto(valorBruto);

    if (texto.length > LIMITE_CARACTERES_NOME) {
        return `${rotuloCampo} deve ter no máximo ${LIMITE_CARACTERES_NOME} caracteres.`;
    }

    if (!REGEX_TEXTO_PJ.test(texto) || !REGEX_CONTEM_LETRA.test(texto)) {
        return `${rotuloCampo} deve conter ao menos uma letra e apenas caracteres comerciais válidos.`;
    }

    return null;
}

// Valida formato de RG para Pessoa Física (5 a 12 caracteres, dígitos/ponto/hífen, 'X' só no final, nunca 'ISENTO')
function validarRgPessoaFisica(valorBruto: string): string | null {
    const rgMaiusculo = valorBruto.trim().toUpperCase();

    if (rgMaiusculo === "ISENTO") {
        return "O valor 'ISENTO' é exclusivo para Pessoa Jurídica (CNPJ).";
    }

    if (rgMaiusculo.length < 5 || rgMaiusculo.length > 12) {
        return "O RG deve ter entre 5 e 12 caracteres.";
    }

    const quantidadeDigitos = rgMaiusculo.match(/\d/g)?.length ?? 0;
    if (!REGEX_RG_PF.test(rgMaiusculo) || quantidadeDigitos < 4) {
        return "Informe um RG válido (dígitos, ponto, hífen e 'X' apenas no final).";
    }

    return null;
}

// Compara cidade digitada com a lista de municípios da UF ignorando acentos, caixa e espaços repetidos
function encontrarMunicipioNaUf(
    municipiosDaUf: readonly string[],
    cidadeInformada: string,
): string | undefined {
    const cidadeNormalizada = normalizarTextoBusca(
        normalizarEspacosTexto(cidadeInformada),
    );

    if (cidadeNormalizada.length === 0) {
        return undefined;
    }

    return municipiosDaUf.find(
        (municipio) =>
            normalizarTextoBusca(normalizarEspacosTexto(municipio)) ===
            cidadeNormalizada,
    );
}

// Constrói o esquema Zod de cadastro validando regras de domínio por tipo de pessoa e transformando para NovoClienteInput
export function criarEsquemaNovoCliente({
    clientesExistentes,
    agenciasDisponiveis,
    municipiosDaUf,
}: ParametrosEsquemaCliente) {
    return z
        .object({
            cpfCnpj: z.string().trim().min(1, "Informe o CPF ou CNPJ."),
            nome: z
                .string()
                .trim()
                .min(1, "Informe o nome completo ou razão social."),
            nomeSocial: z.string().optional(),
            rg: z.string().optional(),
            dataNascimento: z
                .string()
                .trim()
                .min(1, "Informe a data de nascimento ou abertura."),

            email: z
                .string()
                .trim()
                .min(1, "Informe o e-mail.")
                .max(
                    LIMITE_CARACTERES_EMAIL,
                    `O e-mail deve ter no máximo ${LIMITE_CARACTERES_EMAIL} caracteres.`,
                )
                .email("Informe um endereço de e-mail válido."),
            uf: z.string().trim().min(1, "Selecione a UF."),
            cidade: z.string().trim().min(1, "Informe a cidade."),
            tipoLogradouro: z
                .string()
                .trim()
                .min(1, "Selecione o tipo de logradouro."),
            logradouro: z
                .string()
                .trim()
                .min(1, "Informe o nome do logradouro."),
            numero: z.string().trim().min(1, "Informe o número."),
            rendaAnual: z.string().trim().min(1, "Informe a renda anual."),
            patrimonio: z.string().trim().min(1, "Informe o patrimônio."),
            estadoCivil: z.string().trim(),
            codigoAgencia: z.string().trim().min(1, "Selecione uma agência."),
        })
        .superRefine((dados, ctx) => {
            const digitosDocumento = extrairDigitos(dados.cpfCnpj);
            const tipoPessoa = derivarTipoPessoa(digitosDocumento);

            if (tipoPessoa === "indefinido") {
                ctx.addIssue({
                    code: "custom",
                    path: ["cpfCnpj"],
                    message:
                        "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido.",
                });
            } else if (!validarCpfCnpj(digitosDocumento)) {
                ctx.addIssue({
                    code: "custom",
                    path: ["cpfCnpj"],
                    message:
                        tipoPessoa === "juridica"
                            ? "CNPJ inválido. Confira os dígitos informados."
                            : "CPF inválido. Confira os dígitos informados.",
                });
            } else {
                const documentoDuplicado = clientesExistentes.some(
                    (cliente) =>
                        extrairDigitos(cliente.cpfCnpj) === digitosDocumento,
                );

                if (documentoDuplicado) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["cpfCnpj"],
                        message:
                            "Já existe um cliente cadastrado com este CPF/CNPJ.",
                    });
                }
            }

            // Validação de Nome / Razão Social conforme tipo de pessoa
            if (tipoPessoa === "juridica") {
                const erroRazaoSocial = validarTextoPessoaJuridica(
                    dados.nome,
                    "A razão social",
                );
                if (erroRazaoSocial) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["nome"],
                        message: erroRazaoSocial,
                    });
                }
            } else {
                const erroNomePf = validarTextoPessoaFisica(
                    dados.nome,
                    2,
                    "O nome completo",
                );
                if (erroNomePf) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["nome"],
                        message: erroNomePf,
                    });
                }
            }

            // Validação de Nome Social / Nome Fantasia (opcional) conforme tipo de pessoa
            const nomeSocialLimpo = normalizarTextoVazio(dados.nomeSocial);
            if (nomeSocialLimpo !== undefined) {
                if (tipoPessoa === "juridica") {
                    const erroFantasia = validarTextoPessoaJuridica(
                        nomeSocialLimpo,
                        "O nome fantasia",
                    );
                    if (erroFantasia) {
                        ctx.addIssue({
                            code: "custom",
                            path: ["nomeSocial"],
                            message: erroFantasia,
                        });
                    }
                } else {
                    const erroNomeSocial = validarTextoPessoaFisica(
                        nomeSocialLimpo,
                        1,
                        "O nome social",
                    );
                    if (erroNomeSocial) {
                        ctx.addIssue({
                            code: "custom",
                            path: ["nomeSocial"],
                            message: erroNomeSocial,
                        });
                    }
                }
            }

            // Validação de RG: obrigatório "ISENTO" para CNPJ; opcional com regra de formato para CPF
            const rgLimpo = normalizarTextoVazio(dados.rg);
            if (tipoPessoa === "juridica") {
                if (rgLimpo?.toUpperCase() !== "ISENTO") {
                    ctx.addIssue({
                        code: "custom",
                        path: ["rg"],
                        message:
                            "Para Pessoa Jurídica (CNPJ), o RG deve ser 'ISENTO'.",
                    });
                }
            } else if (rgLimpo !== undefined) {
                const erroRgPf = validarRgPessoaFisica(rgLimpo);
                if (erroRgPf) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["rg"],
                        message: erroRgPf,
                    });
                }
            }

            const dataConvertida = normalizarData(dados.dataNascimento);
            if (!dataConvertida) {
                ctx.addIssue({
                    code: "custom",
                    path: ["dataNascimento"],
                    message: "Informe uma data válida.",
                });
            } else if (dataConvertida.getFullYear() < ANO_MINIMO_DATA) {
                ctx.addIssue({
                    code: "custom",
                    path: ["dataNascimento"],
                    message: `A data deve ser a partir do ano ${ANO_MINIMO_DATA}.`,
                });
            } else if (ehDataFutura(dataConvertida)) {
                ctx.addIssue({
                    code: "custom",
                    path: ["dataNascimento"],
                    message: "A data não pode ser futura.",
                });
            }

            const rendaConvertida = normalizarNumero(dados.rendaAnual);
            if (rendaConvertida === undefined) {
                ctx.addIssue({
                    code: "custom",
                    path: ["rendaAnual"],
                    message:
                        "Informe um valor numérico válido para a renda anual.",
                });
            } else if (rendaConvertida < 0) {
                ctx.addIssue({
                    code: "custom",
                    path: ["rendaAnual"],
                    message: "A renda anual não pode ser negativa.",
                });
            }

            const patrimonioConvertido = normalizarNumero(dados.patrimonio);
            if (patrimonioConvertido === undefined) {
                ctx.addIssue({
                    code: "custom",
                    path: ["patrimonio"],
                    message:
                        "Informe um valor numérico válido para o patrimônio.",
                });
            } else if (patrimonioConvertido < 0) {
                ctx.addIssue({
                    code: "custom",
                    path: ["patrimonio"],
                    message: "O patrimônio não pode ser negativo.",
                });
            }

            if (tipoPessoa === "juridica") {
                if (dados.estadoCivil !== "Não Possui") {
                    ctx.addIssue({
                        code: "custom",
                        path: ["estadoCivil"],
                        message:
                            "Para Pessoa Jurídica (CNPJ), o estado civil deve ser 'Não Possui'.",
                    });
                }
            } else if (!isEstadoCivilPfValido(dados.estadoCivil)) {
                ctx.addIssue({
                    code: "custom",
                    path: ["estadoCivil"],
                    message:
                        "Selecione um estado civil válido para Pessoa Física.",
                });
            }

            const codigoAgenciaConvertido = normalizarNumero(
                dados.codigoAgencia,
            );
            const agenciaExiste =
                codigoAgenciaConvertido !== undefined &&
                agenciasDisponiveis.some(
                    (agencia) => agencia.codigo === codigoAgenciaConvertido,
                );

            if (!agenciaExiste) {
                ctx.addIssue({
                    code: "custom",
                    path: ["codigoAgencia"],
                    message: "Selecione uma agência existente.",
                });
            }

            const ufValida = isUfValida(dados.uf);
            if (!ufValida) {
                ctx.addIssue({
                    code: "custom",
                    path: ["uf"],
                    message: "Selecione uma UF válida.",
                });
            } else if (dados.cidade.length > 0) {
                const municipioEncontrado = encontrarMunicipioNaUf(
                    municipiosDaUf,
                    dados.cidade,
                );

                if (!municipioEncontrado) {
                    ctx.addIssue({
                        code: "custom",
                        path: ["cidade"],
                        message:
                            municipiosDaUf.length === 0
                                ? "Aguarde o carregamento ou recarregue os municípios da UF selecionada."
                                : "Selecione uma cidade pertencente à UF escolhida.",
                    });
                }
            }

            if (!isTipoLogradouroValido(dados.tipoLogradouro)) {
                ctx.addIssue({
                    code: "custom",
                    path: ["tipoLogradouro"],
                    message: "Selecione um tipo de logradouro válido.",
                });
            }

            const logradouroLimpo = normalizarEspacosTexto(dados.logradouro);
            if (logradouroLimpo.length > LIMITE_CARACTERES_LOGRADOURO) {
                ctx.addIssue({
                    code: "custom",
                    path: ["logradouro"],
                    message: `O logradouro deve ter no máximo ${LIMITE_CARACTERES_LOGRADOURO} caracteres.`,
                });
            } else if (
                logradouroLimpo.length > 0 &&
                !REGEX_CONTEM_ALFANUMERICO.test(logradouroLimpo)
            ) {
                ctx.addIssue({
                    code: "custom",
                    path: ["logradouro"],
                    message: "Informe um nome de logradouro válido.",
                });
            }

            if (
                dados.numero.length > 0 &&
                !validarNumeroEndereco(dados.numero)
            ) {
                ctx.addIssue({
                    code: "custom",
                    path: ["numero"],
                    message:
                        "Informe um número de 1 a 6 caracteres começando por dígito.",
                });
            }
        })
        .transform((dados, ctx): NovoClienteInput => {
            const cpfCnpj = extrairDigitos(dados.cpfCnpj);
            const tipoPessoa = derivarTipoPessoa(cpfCnpj);
            const nome = normalizarEspacosTexto(dados.nome);
            const nomeSocialBruto = normalizarTextoVazio(dados.nomeSocial);
            const nomeSocial =
                nomeSocialBruto !== undefined
                    ? normalizarEspacosTexto(nomeSocialBruto)
                    : undefined;

            const rgBruto = normalizarTextoVazio(dados.rg);
            const rg =
                tipoPessoa === "juridica"
                    ? "ISENTO"
                    : rgBruto !== undefined
                      ? rgBruto.toUpperCase()
                      : undefined;

            const dataNascimento = normalizarData(dados.dataNascimento);
            const rendaAnual = normalizarNumero(dados.rendaAnual);
            const patrimonio = normalizarNumero(dados.patrimonio);
            const codigoAgencia = normalizarNumero(dados.codigoAgencia);

            let estadoCivil: EstadoCivilPessoaFisica | "Não Possui";
            if (tipoPessoa === "juridica") {
                estadoCivil = "Não Possui";
            } else if (isEstadoCivilPfValido(dados.estadoCivil)) {
                estadoCivil = dados.estadoCivil;
            } else {
                // Nunca inventa "Solteiro" quando o estado civil de PF não é válido
                ctx.addIssue({
                    code: "custom",
                    path: ["estadoCivil"],
                    message:
                        "Selecione um estado civil válido para Pessoa Física.",
                });
                return z.NEVER;
            }

            const ufNormalizada = dados.uf.trim().toUpperCase();
            const tipoLogradouroLimpo = dados.tipoLogradouro.trim();
            const municipioOficial = encontrarMunicipioNaUf(
                municipiosDaUf,
                dados.cidade,
            );

            if (
                !isUfValida(ufNormalizada) ||
                !isTipoLogradouroValido(tipoLogradouroLimpo) ||
                !municipioOficial
            ) {
                ctx.addIssue({
                    code: "custom",
                    path: ["cidade"],
                    message:
                        "Selecione UF, cidade e tipo de logradouro válidos.",
                });
                return z.NEVER;
            }

            const endereco = comporEndereco({
                tipoLogradouro: tipoLogradouroLimpo,
                logradouro: dados.logradouro,
                numero: dados.numero,
                cidade: municipioOficial,
                uf: ufNormalizada,
            });

            return {
                cpfCnpj,
                ...(rg !== undefined ? { rg } : {}),
                ...(dataNascimento !== undefined ? { dataNascimento } : {}),
                nome,
                ...(nomeSocial !== undefined ? { nomeSocial } : {}),
                email: dados.email.trim().toLowerCase(),
                endereco,
                ...(rendaAnual !== undefined ? { rendaAnual } : {}),
                ...(patrimonio !== undefined ? { patrimonio } : {}),
                estadoCivil,
                ...(codigoAgencia !== undefined ? { codigoAgencia } : {}),
            };
        });
}

export type EsquemaNovoCliente = ReturnType<typeof criarEsquemaNovoCliente>;
export type NovoClienteFormInput = z.input<EsquemaNovoCliente>;
export type NovoClienteFormOutput = z.output<EsquemaNovoCliente>;
