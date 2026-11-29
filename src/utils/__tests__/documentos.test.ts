import { describe, expect, it } from "vitest";
import { validarCnpj, validarCpf, validarCpfCnpj } from "../documentos";

describe("documentos (dígitos verificadores de CPF e CNPJ)", () => {
    it("aceita CPFs matematicamente válidos com ou sem máscara, incluindo dígito verificador zero", () => {
        expect(validarCpf("52998224725")).toBe(true);
        expect(validarCpf("529.982.247-25")).toBe(true);
        expect(validarCpf("390.533.447-05")).toBe(true);
        expect(validarCpfCnpj("529.982.247-25")).toBe(true);
    });

    it("aceita CNPJs matematicamente válidos com ou sem máscara", () => {
        expect(validarCnpj("11222333000181")).toBe(true);
        expect(validarCnpj("11.222.333/0001-81")).toBe(true);
        expect(validarCnpj("11.444.777/0001-61")).toBe(true);
        expect(validarCpfCnpj("11.222.333/0001-81")).toBe(true);
    });

    it("recusa CPFs e CNPJs com dígitos verificadores inválidos ou comprimento incorreto", () => {
        expect(validarCpf("529.982.247-26")).toBe(false);
        expect(validarCpf("529.982.247-15")).toBe(false);
        expect(validarCnpj("11.222.333/0001-82")).toBe(false);
        expect(validarCnpj("11.222.333/0001-91")).toBe(false);
        expect(validarCpfCnpj("123456789")).toBe(false);
        expect(validarCpfCnpj("")).toBe(false);
    });

    it("recusa sequências compostas apenas por dígitos repetidos mesmo quando passariam no módulo 11", () => {
        expect(validarCpf("000.000.000-00")).toBe(false);
        expect(validarCpf("111.111.111-11")).toBe(false);
        expect(validarCpf("99999999999")).toBe(false);
        expect(validarCnpj("00.000.000/0000-00")).toBe(false);
        expect(validarCnpj("11.111.111/1111-11")).toBe(false);
        expect(validarCpfCnpj("222.222.222-22")).toBe(false);
    });
});
