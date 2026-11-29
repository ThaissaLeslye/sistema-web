import { describe, expect, it } from "vitest";
import { aplicarMascaraMoeda } from "../formatadores";

describe("aplicarMascaraMoeda", () => {
    it("insere dígitos da direita para a esquerda com vírgula fixa e duas casas decimais", () => {
        expect(aplicarMascaraMoeda("0")).toBe("0,00");
        expect(aplicarMascaraMoeda("5")).toBe("0,05");
        expect(aplicarMascaraMoeda("50")).toBe("0,50");
        expect(aplicarMascaraMoeda("12345")).toBe("123,45");
    });

    it("adiciona separador de milhar com ponto a partir de mil", () => {
        expect(aplicarMascaraMoeda("100000")).toBe("1.000,00");
        expect(aplicarMascaraMoeda("123456789")).toBe("1.234.567,89");
    });

    it("respeita o limite máximo de 12 dígitos ignorando excedentes", () => {
        expect(aplicarMascaraMoeda("123456789012")).toBe("1.234.567.890,12");
        expect(aplicarMascaraMoeda("12345678901299")).toBe("1.234.567.890,12");
    });

    it("remove caracteres não numéricos de texto colado e mantém string vazia quando sem dígitos", () => {
        expect(aplicarMascaraMoeda("R$ 1.234,56abc")).toBe("1.234,56");
        expect(aplicarMascaraMoeda("")).toBe("");
        expect(aplicarMascaraMoeda("R$ ---")).toBe("");
    });
});
