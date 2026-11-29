import { describe, expect, it } from "vitest";
import type { Agencia, Cliente } from "../../types/banking";
import {
    criarEsquemaNovoCliente,
    type NovoClienteFormInput,
} from "../clienteSchema";
import { derivarTipoPessoa } from "../normalizadores";

const CLIENTES_EXISTENTES_MOCK: readonly Cliente[] = [
    {
        id: "CLI-001",
        cpfCnpj: "39053344705",
        nome: "Ana Souza",
        email: "ana@email.com",
        endereco: "Rua das Flores, 123",
        estadoCivil: "Solteiro",
        codigoAgencia: 1001,
    },
];

const AGENCIAS_MOCK: readonly Agencia[] = [
    {
        id: "AG-01",
        codigo: 1001,
        nome: "Agência Central",
        endereco: "Av. Paulista, 1000",
    },
    {
        id: "AG-02",
        codigo: 1002,
        nome: "Agência Faria Lima",
        endereco: "Av. Brigadeiro Faria Lima, 2200",
    },
];

const MUNICIPIOS_ES_MOCK: readonly string[] = [
    "Serra",
    "Vila Velha",
    "Vitória",
];

function obterErrosCampo(
    issues: readonly {
        readonly path: readonly PropertyKey[];
        readonly message: string;
    }[],
    campo: keyof NovoClienteFormInput,
): string[] {
    return issues
        .filter((issue) => issue.path[0] === campo)
        .map((issue) => issue.message);
}

const BASE_PF_VALIDA = {
    nome: "Marina Silva",
    nomeSocial: "",
    cpfCnpj: "529.982.247-25",
    rg: "",
    dataNascimento: "1990-05-14",
    email: "Marina@Exemplo.COM",
    uf: "ES",
    cidade: "Vitória",
    tipoLogradouro: "Rua",
    logradouro: "das Flores",
    numero: "200",
    rendaAnual: "85.000,50",
    patrimonio: "250000,00",
    estadoCivil: "Casado",
    codigoAgencia: "1001",
};

const BASE_PJ_VALIDA = {
    nome: "Padaria Horizonte Ltda",
    nomeSocial: "Horizonte Pães",
    cpfCnpj: "11.222.333/0001-81",
    rg: "ISENTO",
    dataNascimento: "2015-08-01",
    email: "Contato@Horizonte.COM.BR",
    uf: "ES",
    cidade: "Vila Velha",
    tipoLogradouro: "Av.",
    logradouro: "Central",
    numero: "500",
    rendaAnual: "420000,00",
    patrimonio: "900000",
    estadoCivil: "Não Possui",
    codigoAgencia: "1002",
};

describe("criarEsquemaNovoCliente", () => {
    const esquema = criarEsquemaNovoCliente({
        clientesExistentes: CLIENTES_EXISTENTES_MOCK,
        agenciasDisponiveis: AGENCIAS_MOCK,
        municipiosDaUf: MUNICIPIOS_ES_MOCK,
    });

    it("deriva corretamente o tipo de pessoa conforme a quantidade de dígitos do documento", () => {
        expect(derivarTipoPessoa("529.982.247-25")).toBe("fisica");
        expect(derivarTipoPessoa("11.222.333/0001-81")).toBe("juridica");
        expect(derivarTipoPessoa("123.456")).toBe("indefinido");
        expect(derivarTipoPessoa("")).toBe("indefinido");
    });

    it("valida cliente de CPF normalizando documento, e-mail em minúsculas, números com vírgula, endereço composto e omitindo opcionais vazios", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            nome: "  Marina   Silva  ",
            nomeSocial: "   ",
            cidade: "vitoria",
        });

        expect(resultado.success).toBe(true);
        if (!resultado.success) return;

        expect(resultado.data.cpfCnpj).toBe("52998224725");
        expect(resultado.data.nome).toBe("Marina Silva");
        expect(resultado.data.email).toBe("marina@exemplo.com");
        expect(resultado.data.endereco).toBe("Rua das Flores 200 - Vitória ES");
        expect(resultado.data.rendaAnual).toBe(85000.5);
        expect(resultado.data.patrimonio).toBe(250000);
        expect(resultado.data.estadoCivil).toBe("Casado");
        expect(resultado.data.codigoAgencia).toBe(1001);
        expect(resultado.data.dataNascimento).toBeInstanceOf(Date);
        expect("rg" in resultado.data).toBe(false);
        expect("nomeSocial" in resultado.data).toBe(false);
    });

    it("rejeita documento que não tenha 11 ou 14 dígitos", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            cpfCnpj: "123.456.789",
        });

        expect(resultado.success).toBe(false);
        if (resultado.success) return;

        const errosDocumento = obterErrosCampo(
            resultado.error.issues,
            "cpfCnpj",
        );
        expect(errosDocumento.length).toBeGreaterThan(0);
    });

    it("rejeita CPF/CNPJ já cadastrado mesmo quando enviado com pontuação diferente", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            cpfCnpj: "390.533.447-05",
        });

        expect(resultado.success).toBe(false);
        if (resultado.success) return;

        const errosDocumento = obterErrosCampo(
            resultado.error.issues,
            "cpfCnpj",
        );
        expect(errosDocumento[0]).toContain("Já existe um cliente");
    });

    it("rejeita renda anual ou patrimônio negativos", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            rendaAnual: "-1500,00",
            patrimonio: "-10",
        });

        expect(resultado.success).toBe(false);
        if (resultado.success) return;

        expect(
            obterErrosCampo(resultado.error.issues, "rendaAnual")[0],
        ).toContain("negativa");
        expect(
            obterErrosCampo(resultado.error.issues, "patrimonio")[0],
        ).toContain("negativo");
    });

    // --- 5 testes: Campos que mudam conforme o tipo (RG e Estado Civil) ---

    it("1. exige RG igual a 'ISENTO' e estado civil 'Não Possui' para Pessoa Jurídica (CNPJ)", () => {
        const resultado = esquema.safeParse(BASE_PJ_VALIDA);

        expect(resultado.success).toBe(true);
        if (!resultado.success) return;

        expect(resultado.data.cpfCnpj).toBe("11222333000181");
        expect(resultado.data.rg).toBe("ISENTO");
        expect(resultado.data.estadoCivil).toBe("Não Possui");
        expect(resultado.data.email).toBe("contato@horizonte.com.br");
        expect(resultado.data.endereco).toBe("Av. Central 500 - Vila Velha ES");
    });

    it("2. rejeita CNPJ quando RG não é 'ISENTO' (vazio ou numérico)", () => {
        const semRg = esquema.safeParse({ ...BASE_PJ_VALIDA, rg: "" });
        const rgNumerico = esquema.safeParse({
            ...BASE_PJ_VALIDA,
            rg: "12345678",
        });

        expect(semRg.success).toBe(false);
        expect(rgNumerico.success).toBe(false);
        if (!semRg.success) {
            expect(obterErrosCampo(semRg.error.issues, "rg")[0]).toContain(
                "ISENTO",
            );
        }
    });

    it("3. valida RG opcional de CPF com 'X' no final e normaliza para maiúsculas", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            rg: "12.345.678-x",
        });

        expect(resultado.success).toBe(true);
        if (!resultado.success) return;

        expect(resultado.data.rg).toBe("12.345.678-X");
    });

    it("4. rejeita RG de CPF com 'ISENTO', 'X' no meio ou fora do limite de 5 a 12 caracteres", () => {
        const comIsento = esquema.safeParse({
            ...BASE_PF_VALIDA,
            rg: "ISENTO",
        });
        const comXNoMeio = esquema.safeParse({
            ...BASE_PF_VALIDA,
            rg: "12X45678",
        });
        const muitoCurto = esquema.safeParse({ ...BASE_PF_VALIDA, rg: "1234" });

        expect(comIsento.success).toBe(false);
        expect(comXNoMeio.success).toBe(false);
        expect(muitoCurto.success).toBe(false);
    });

    it("5. rejeita estado civil inválido para CPF sem aplicar fallback 'Solteiro'", () => {
        const comNaoPossui = esquema.safeParse({
            ...BASE_PF_VALIDA,
            estadoCivil: "Não Possui",
        });
        const vazio = esquema.safeParse({
            ...BASE_PF_VALIDA,
            estadoCivil: "",
        });

        expect(comNaoPossui.success).toBe(false);
        expect(vazio.success).toBe(false);
        if (!comNaoPossui.success) {
            expect(
                obterErrosCampo(comNaoPossui.error.issues, "estadoCivil")[0],
            ).toContain("estado civil válido");
        }
    });

    // --- 4 testes: Nome e Nome Social por tipo ---

    it("6. exige ao menos duas palavras no nome de Pessoa Física e rejeita números ou símbolos", () => {
        const umaPalavra = esquema.safeParse({
            ...BASE_PF_VALIDA,
            nome: "Marina",
        });
        const comNumero = esquema.safeParse({
            ...BASE_PF_VALIDA,
            nome: "Marina Silva 2",
        });

        expect(umaPalavra.success).toBe(false);
        expect(comNumero.success).toBe(false);
        if (!umaPalavra.success) {
            expect(
                obterErrosCampo(umaPalavra.error.issues, "nome")[0],
            ).toContain("duas palavras");
        }
    });

    it("7. aceita nome social de PF com uma única palavra, apóstrofo/hífen e normaliza espaços repetidos", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            nome: "  Ana-Clara   D'Ávila  ",
            nomeSocial: "   Sol   ",
        });

        expect(resultado.success).toBe(true);
        if (!resultado.success) return;

        expect(resultado.data.nome).toBe("Ana-Clara D'Ávila");
        expect(resultado.data.nomeSocial).toBe("Sol");
    });

    it("8. aceita números e símbolos comuns na razão social e nome fantasia de PJ, exigindo ao menos uma letra", () => {
        const pjValida = esquema.safeParse({
            ...BASE_PJ_VALIDA,
            nome: "  Tech & Soluções 24/7 Ltda.  ",
            nomeSocial: "  Estúdio 360º  ",
        });
        const pjSemLetras = esquema.safeParse({
            ...BASE_PJ_VALIDA,
            nome: "12345-678 / 0001",
        });

        expect(pjValida.success).toBe(true);
        if (pjValida.success) {
            expect(pjValida.data.nome).toBe("Tech & Soluções 24/7 Ltda.");
            expect(pjValida.data.nomeSocial).toBe("Estúdio 360º");
        }

        expect(pjSemLetras.success).toBe(false);
    });

    it("9. rejeita nome ou razão social que ultrapasse 100 caracteres após normalizar espaços", () => {
        const nomeLongo = `Maria ${"Silva ".repeat(20)}Santos`;
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            nome: nomeLongo,
        });

        expect(resultado.success).toBe(false);
        if (!resultado.success) {
            expect(
                obterErrosCampo(resultado.error.issues, "nome")[0],
            ).toContain("100 caracteres");
        }
    });

    it("10. recusa cidade que não pertence à UF selecionada", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            uf: "ES",
            cidade: "São Paulo",
        });

        expect(resultado.success).toBe(false);
        if (resultado.success) return;

        const errosCidade = obterErrosCampo(resultado.error.issues, "cidade");
        expect(errosCidade[0]).toContain("pertencente à UF");
    });

    it("11. recusa número 'sem número'/'S/N' e tipo de logradouro fora da lista padronizada", () => {
        const resultado = esquema.safeParse({
            ...BASE_PF_VALIDA,
            tipoLogradouro: "Avenida",
            numero: "S/N",
        });

        expect(resultado.success).toBe(false);
        if (resultado.success) return;

        const errosTipo = obterErrosCampo(
            resultado.error.issues,
            "tipoLogradouro",
        );
        const errosNumero = obterErrosCampo(resultado.error.issues, "numero");
        expect(errosTipo[0]).toContain("tipo de logradouro");
        expect(errosNumero[0]).toContain("começando por dígito");
    });

    it("12. recusa CPF/CNPJ com dígitos verificadores inválidos ou sequência repetida", () => {
        const cpfInvalido = esquema.safeParse({
            ...BASE_PF_VALIDA,
            cpfCnpj: "529.982.247-99",
        });
        const cpfRepetido = esquema.safeParse({
            ...BASE_PF_VALIDA,
            cpfCnpj: "111.111.111-11",
        });
        const cnpjInvalido = esquema.safeParse({
            ...BASE_PJ_VALIDA,
            cpfCnpj: "11.222.333/0001-99",
        });

        expect(cpfInvalido.success).toBe(false);
        expect(cpfRepetido.success).toBe(false);
        expect(cnpjInvalido.success).toBe(false);

        if (!cpfInvalido.success) {
            expect(
                obterErrosCampo(cpfInvalido.error.issues, "cpfCnpj")[0],
            ).toContain("CPF inválido");
        }
        if (!cnpjInvalido.success) {
            expect(
                obterErrosCampo(cnpjInvalido.error.issues, "cpfCnpj")[0],
            ).toContain("CNPJ inválido");
        }
    });

    it("13. recusa data anterior ao ano 1900 e e-mail acima de 254 caracteres", () => {
        const dataAntiga = esquema.safeParse({
            ...BASE_PF_VALIDA,
            dataNascimento: "1899-12-31",
        });
        const emailLongo = esquema.safeParse({
            ...BASE_PF_VALIDA,
            email: `${"a".repeat(250)}@exemplo.com`,
        });

        expect(dataAntiga.success).toBe(false);
        expect(emailLongo.success).toBe(false);

        if (!dataAntiga.success) {
            expect(
                obterErrosCampo(dataAntiga.error.issues, "dataNascimento")[0],
            ).toContain("1900");
        }
        if (!emailLongo.success) {
            expect(
                obterErrosCampo(emailLongo.error.issues, "email")[0],
            ).toContain("254 caracteres");
        }
    });
});
