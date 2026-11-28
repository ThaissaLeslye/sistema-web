import { describe, expect, it } from "vitest";
import {
    comporEndereco,
    isTipoLogradouroValido,
    isUfValida,
    validarNumeroEndereco,
} from "../endereco";

describe("endereco (composição e validações de domínio)", () => {
    it("compõe o endereço no formato 'tipo nome número - bairro - cidade UF' respeitando 'Av.' abreviado e 'Rua' por extenso", () => {
        const avenida = comporEndereco({
            tipoLogradouro: "Av.",
            logradouro: "  Paulista  ",
            numero: " 1000 ",
            bairro: "  Bela   Vista ",
            cidade: "  São   Paulo ",
            uf: "SP",
        });

        const rua = comporEndereco({
            tipoLogradouro: "Rua",
            logradouro: "das Flores",
            numero: "123",
            bairro: "Centro",
            cidade: "Vitória",
            uf: "ES",
        });

        expect(avenida).toBe("Av. Paulista 1000 - Bela Vista - São Paulo SP");
        expect(rua).toBe("Rua das Flores 123 - Centro - Vitória ES");
    });

    it("normaliza sufixo alfabético do número em maiúsculas e preserva acentuação na composição", () => {
        const endereco = comporEndereco({
            tipoLogradouro: "Praça",
            logradouro: "da   Sé",
            numero: "42b",
            bairro: "Sé",
            cidade: "São José do Calçado",
            uf: "ES",
        });

        expect(endereco).toBe("Praça da Sé 42B - Sé - São José do Calçado ES");
    });

    it("valida número com 1 a 6 caracteres começando por dígito e rejeita 'S/N', 'sem número' ou excesso de caracteres", () => {
        expect(validarNumeroEndereco("5")).toBe(true);
        expect(validarNumeroEndereco("1000")).toBe(true);
        expect(validarNumeroEndereco("12A")).toBe(true);
        expect(validarNumeroEndereco("123456")).toBe(true);

        expect(validarNumeroEndereco("")).toBe(false);
        expect(validarNumeroEndereco("S/N")).toBe(false);
        expect(validarNumeroEndereco("sem número")).toBe(false);
        expect(validarNumeroEndereco("A123")).toBe(false);
        expect(validarNumeroEndereco("1234567")).toBe(false);
        expect(validarNumeroEndereco("12 34")).toBe(false);
    });

    it("valida siglas de UF e tipos de logradouro permitidos via type guards sem aceitar valores fora do domínio", () => {
        expect(isUfValida("ES")).toBe(true);
        expect(isUfValida("sp")).toBe(true);
        expect(isUfValida("XX")).toBe(false);

        expect(isTipoLogradouroValido("Rua")).toBe(true);
        expect(isTipoLogradouroValido("Av.")).toBe(true);
        expect(isTipoLogradouroValido("Avenida")).toBe(false);
        expect(isTipoLogradouroValido("Beco")).toBe(false);
    });
});
