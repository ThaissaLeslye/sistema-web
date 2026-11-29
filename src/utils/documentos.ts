import { extrairDigitos } from "./normalizadores";

const REGEX_TODOS_DIGITOS_IGUAIS = /^(\d)\1+$/;

const PESOS_CNPJ_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const PESOS_CNPJ_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

// Calcula um dígito verificador pelo módulo 11 a partir de uma sequência de pesos
function calcularDigitoModulo11(
    digitos: string,
    pesos: readonly number[],
): number {
    let soma = 0;

    for (let i = 0; i < pesos.length; i += 1) {
        const peso = pesos[i];
        const caractere = digitos[i];
        if (peso === undefined || caractere === undefined) {
            return -1;
        }
        soma += Number(caractere) * peso;
    }

    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
}

// Valida CPF (11 dígitos) recusando sequências repetidas e conferindo os dois dígitos verificadores
export function validarCpf(valor: string): boolean {
    const digitos = extrairDigitos(valor);

    if (digitos.length !== 11 || REGEX_TODOS_DIGITOS_IGUAIS.test(digitos)) {
        return false;
    }

    const dv1 = calcularDigitoModulo11(
        digitos.slice(0, 9),
        [10, 9, 8, 7, 6, 5, 4, 3, 2],
    );
    if (dv1 !== Number(digitos[9])) {
        return false;
    }

    const dv2 = calcularDigitoModulo11(
        digitos.slice(0, 10),
        [11, 10, 9, 8, 7, 6, 5, 4, 3, 2],
    );
    return dv2 === Number(digitos[10]);
}

// Valida CNPJ (14 dígitos) recusando sequências repetidas e conferindo os dois dígitos verificadores
export function validarCnpj(valor: string): boolean {
    const digitos = extrairDigitos(valor);

    if (digitos.length !== 14 || REGEX_TODOS_DIGITOS_IGUAIS.test(digitos)) {
        return false;
    }

    const dv1 = calcularDigitoModulo11(digitos.slice(0, 12), PESOS_CNPJ_DV1);
    if (dv1 !== Number(digitos[12])) {
        return false;
    }

    const dv2 = calcularDigitoModulo11(digitos.slice(0, 13), PESOS_CNPJ_DV2);
    return dv2 === Number(digitos[13]);
}

// Valida CPF (11 dígitos) ou CNPJ (14 dígitos) aplicando o algoritmo oficial de dígitos verificadores
export function validarCpfCnpj(valor: string): boolean {
    const digitos = extrairDigitos(valor);

    if (digitos.length === 11) {
        return validarCpf(digitos);
    }

    if (digitos.length === 14) {
        return validarCnpj(digitos);
    }

    return false;
}
