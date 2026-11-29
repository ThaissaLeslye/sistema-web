import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState, type ChangeEvent } from "react";
import { Alert, Button, Col, Form, InputGroup, Row } from "react-bootstrap";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { CampoCidadePesquisavel } from "../components/CampoCidadePesquisavel";
import { useDadosBancarios } from "../hooks/useDadosBancarios";
import { carregarMunicipiosPorUf } from "../services/municipiosService";
import type { EstadoRequisicao } from "../types/banking";
import {
    criarEsquemaNovoCliente,
    type NovoClienteFormInput,
    type NovoClienteFormOutput,
} from "../utils/clienteSchema";
import {
    TIPOS_LOGRADOURO,
    UFS_BRASIL,
    isUfValida,
    type SiglaUf,
} from "../utils/endereco";
import {
    aplicarMascaraCpfCnpj,
    aplicarMascaraData,
    aplicarMascaraMoeda,
} from "../utils/formatadores";
import {
    ESTADOS_CIVIS_PF,
    derivarTipoPessoa,
    type TipoPessoaFormulario,
} from "../utils/normalizadores";

export interface EstadoNavegacaoCadastro {
    clienteCadastrado?: {
        id: string;
        nome: string;
    };
}

// Combina múltiplos IDs de descrição acessível (ajuda, aviso de bloqueio e erro) sem espaços sobrando
function combinarIdsDescricao(
    ...ids: Array<string | undefined>
): string | undefined {
    const validos = ids.filter((id): id is string => Boolean(id));
    return validos.length > 0 ? validos.join(" ") : undefined;
}

const ROTULOS_TIPO_PESSOA: Record<TipoPessoaFormulario, string> = {
    fisica: "Pessoa Física",
    juridica: "Pessoa Jurídica",
    indefinido: "Tipo indefinido",
};

export function NovoClientePage() {
    const navigate = useNavigate();
    const { estado, clientes, agencias, adicionarCliente, recarregar } =
        useDadosBancarios();

    const [estadoMunicipios, setEstadoMunicipios] = useState<
        EstadoRequisicao<readonly string[]>
    >({ status: "idle" });

    const municipiosDaUf = useMemo(
        () =>
            estadoMunicipios.status === "success" ? estadoMunicipios.dados : [],
        [estadoMunicipios],
    );

    const esquema = useMemo(
        () =>
            criarEsquemaNovoCliente({
                clientesExistentes: clientes,
                agenciasDisponiveis: agencias,
                municipiosDaUf,
            }),
        [clientes, agencias, municipiosDaUf],
    );

    const {
        register,
        handleSubmit,
        control,
        getValues,
        setValue,
        formState: { errors, isSubmitting, submitCount },
    } = useForm<NovoClienteFormInput, unknown, NovoClienteFormOutput>({
        resolver: zodResolver(esquema),
        defaultValues: {
            cpfCnpj: "",
            nome: "",
            nomeSocial: "",
            rg: "",
            dataNascimento: "",
            email: "",
            uf: "",
            cidade: "",
            bairro: "",
            tipoLogradouro: "",
            logradouro: "",
            numero: "",
            rendaAnual: "",
            patrimonio: "",
            estadoCivil: "",
            codigoAgencia: "",
        },
    });

    const documentoAtual = useWatch({
        control,
        name: "cpfCnpj",
        defaultValue: "",
    });

    const ufAtual = useWatch({
        control,
        name: "uf",
        defaultValue: "",
    });

    const tipoPessoa = derivarTipoPessoa(documentoAtual);
    const pessoaJuridica = tipoPessoa === "juridica";
    const camposBloqueados = tipoPessoa === "indefinido";
    const idAvisoBloqueio = camposBloqueados
        ? "aviso-campos-bloqueados"
        : undefined;
    const possuiErros = submitCount > 0 && Object.keys(errors).length > 0;

    const ufSelecionada = isUfValida(ufAtual) ? ufAtual : undefined;
    const carregandoMunicipios = estadoMunicipios.status === "loading";
    const erroMunicipios =
        estadoMunicipios.status === "error"
            ? estadoMunicipios.mensagem
            : undefined;
    const cidadeDesabilitada =
        camposBloqueados ||
        !ufSelecionada ||
        carregandoMunicipios ||
        Boolean(erroMunicipios);

    const carregarMunicipiosDaUf = (ufAlvo: SiglaUf): void => {
        setEstadoMunicipios({ status: "loading" });

        void carregarMunicipiosPorUf(ufAlvo)
            .then((municipios) => {
                if (getValues("uf").trim().toUpperCase() !== ufAlvo) {
                    return;
                }
                setEstadoMunicipios({ status: "success", dados: municipios });
            })
            .catch((erro: unknown) => {
                if (getValues("uf").trim().toUpperCase() !== ufAlvo) {
                    return;
                }
                const mensagem =
                    erro instanceof Error
                        ? erro.message
                        : "Não foi possível carregar os municípios desta UF.";
                setEstadoMunicipios({ status: "error", mensagem });
            });
    };

    const handleChangeUf = (evento: ChangeEvent<HTMLSelectElement>): void => {
        const ufLimpa = evento.target.value.trim().toUpperCase();
        setValue("cidade", "", { shouldValidate: false });

        if (isUfValida(ufLimpa)) {
            carregarMunicipiosDaUf(ufLimpa);
        } else {
            setEstadoMunicipios({ status: "idle" });
        }
    };

    const handleTentarNovamenteMunicipios = (): void => {
        if (ufSelecionada) {
            carregarMunicipiosDaUf(ufSelecionada);
        }
    };

    const handleChangeDocumento = (
        evento: ChangeEvent<HTMLInputElement>,
    ): void => {
        const valorFormatado = aplicarMascaraCpfCnpj(evento.target.value);
        evento.target.value = valorFormatado;

        const novoTipo = derivarTipoPessoa(valorFormatado);

        if (novoTipo !== tipoPessoa) {
            if (novoTipo === "juridica") {
                setValue("rg", "ISENTO", {
                    shouldValidate: submitCount > 0,
                });
                setValue("estadoCivil", "Não Possui", {
                    shouldValidate: submitCount > 0,
                });
            } else {
                // Limpa RG e estado civil sempre que o tipo mudar para Pessoa Física ou indefinido
                setValue("rg", "", { shouldValidate: false });
                setValue("estadoCivil", "", { shouldValidate: false });
            }
        }
    };

    const handleChangeData = (evento: ChangeEvent<HTMLInputElement>): void => {
        evento.target.value = aplicarMascaraData(evento.target.value);
    };

    const handleChangeMoeda = (evento: ChangeEvent<HTMLInputElement>): void => {
        evento.target.value = aplicarMascaraMoeda(evento.target.value);
    };

    const onSubmit = (dadosValidos: NovoClienteFormOutput): void => {
        const clienteCriado = adicionarCliente(dadosValidos);
        const estadoNavegacao: EstadoNavegacaoCadastro = {
            clienteCadastrado: {
                id: clienteCriado.id,
                nome: clienteCriado.nome,
            },
        };

        navigate("/", { state: estadoNavegacao });
    };

    const linkVoltar = (
        <div className="mb-3">
            <Link to="/" className="text-decoration-none small fw-semibold">
                ← Voltar para clientes
            </Link>
        </div>
    );

    if (estado.status === "idle" || estado.status === "loading") {
        return (
            <section
                className="bg-white border rounded-3 p-3 p-md-4"
                aria-labelledby="titulo-novo-cliente-carregando"
            >
                {linkVoltar}
                <h1
                    id="titulo-novo-cliente-carregando"
                    className="h4 text-uppercase fw-bold mb-3"
                    style={{ color: "var(--cor-primaria)" }}
                >
                    Novo Cliente
                </h1>
                <div className="estado-painel" role="status" aria-live="polite">
                    <p className="estado-painel__texto">
                        Carregando agências e dados de referência...
                    </p>
                </div>
            </section>
        );
    }

    if (estado.status === "error") {
        return (
            <section
                className="bg-white border rounded-3 p-3 p-md-4"
                aria-labelledby="titulo-novo-cliente-erro"
            >
                {linkVoltar}
                <h1
                    id="titulo-novo-cliente-erro"
                    className="h4 text-uppercase fw-bold mb-3"
                    style={{ color: "var(--cor-primaria)" }}
                >
                    Novo Cliente
                </h1>
                <div className="estado-painel estado-painel--erro" role="alert">
                    <p className="estado-painel__texto">{estado.mensagem}</p>
                    <button
                        type="button"
                        className="botao-secundario"
                        onClick={recarregar}
                    >
                        Tentar novamente
                    </button>
                </div>
            </section>
        );
    }

    return (
        <section
            className="bg-white border rounded-3 p-3 p-md-4"
            aria-labelledby="titulo-novo-cliente"
        >
            {linkVoltar}

            <div className="border-bottom pb-3 mb-3">
                <h1
                    id="titulo-novo-cliente"
                    className="h4 text-uppercase fw-bold mb-1"
                    style={{ color: "var(--cor-primaria)" }}
                >
                    Novo Cliente
                </h1>
                <p
                    className="small mb-0"
                    style={{ color: "var(--cor-texto-secundario)" }}
                >
                    Campos marcados com{" "}
                    <span className="text-danger fw-bold">*</span> são
                    obrigatórios.
                </p>
            </div>

            {possuiErros && (
                <Alert variant="danger" role="alert" className="mb-3">
                    Revise os campos destacados abaixo antes de concluir o
                    cadastro.
                </Alert>
            )}

            <Form noValidate onSubmit={handleSubmit(onSubmit)}>
                <Row className="g-3">
                    {/* 1º Campo: CPF / CNPJ — define o tipo de pessoa e libera os demais campos */}
                    <Col xs={12}>
                        <Form.Group controlId="campo-cpf-cnpj">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                CPF / CNPJ{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <InputGroup hasValidation>
                                <Form.Control
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    maxLength={18}
                                    placeholder="000.000.000-00 ou 00.000.000/0000-00"
                                    required
                                    isInvalid={Boolean(errors.cpfCnpj)}
                                    aria-invalid={Boolean(errors.cpfCnpj)}
                                    aria-describedby={combinarIdsDescricao(
                                        "tipo-pessoa-identificado",
                                        "ajuda-cpfCnpj",
                                        idAvisoBloqueio,
                                        errors.cpfCnpj
                                            ? "erro-cpfCnpj"
                                            : undefined,
                                    )}
                                    {...register("cpfCnpj", {
                                        onChange: handleChangeDocumento,
                                    })}
                                />
                                <InputGroup.Text
                                    id="tipo-pessoa-identificado"
                                    aria-live="polite"
                                    className={
                                        camposBloqueados
                                            ? "small text-secondary bg-light"
                                            : "small fw-semibold bg-light"
                                    }
                                    style={
                                        !camposBloqueados
                                            ? { color: "var(--cor-primaria)" }
                                            : undefined
                                    }
                                >
                                    {ROTULOS_TIPO_PESSOA[tipoPessoa]}
                                </InputGroup.Text>
                                {errors.cpfCnpj && (
                                    <Form.Control.Feedback
                                        id="erro-cpfCnpj"
                                        type="invalid"
                                    >
                                        {errors.cpfCnpj.message}
                                    </Form.Control.Feedback>
                                )}
                            </InputGroup>
                            <Form.Text
                                id="ajuda-cpfCnpj"
                                className="text-secondary d-block"
                            >
                                {tipoPessoa === "fisica"
                                    ? "CPF identificado (11 dígitos) — cadastro de Pessoa Física."
                                    : tipoPessoa === "juridica"
                                      ? "CNPJ identificado (14 dígitos) — cadastro de Pessoa Jurídica."
                                      : "Informe 11 dígitos para CPF ou 14 dígitos para CNPJ."}
                            </Form.Text>
                            {camposBloqueados && (
                                <Form.Text
                                    id="aviso-campos-bloqueados"
                                    className="d-block fw-semibold mt-1"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Os demais campos permanecem desabilitados
                                    até que um CPF (11 dígitos) ou CNPJ (14
                                    dígitos) seja preenchido.
                                </Form.Text>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Nome completo / Razão social */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-nome">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                {pessoaJuridica
                                    ? "Razão social"
                                    : "Nome completo"}{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                autoComplete="name"
                                maxLength={100}
                                disabled={camposBloqueados}
                                placeholder={
                                    pessoaJuridica
                                        ? "Ex.: Padaria Estrela Ltda"
                                        : "Ex.: Marina Souza Lima"
                                }
                                required
                                isInvalid={Boolean(errors.nome)}
                                aria-invalid={Boolean(errors.nome)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.nome ? "erro-nome" : undefined,
                                )}
                                {...register("nome")}
                            />
                            {errors.nome && (
                                <Form.Control.Feedback
                                    id="erro-nome"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.nome.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Nome social / Nome fantasia (opcional) */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-nome-social">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                {pessoaJuridica
                                    ? "Nome fantasia"
                                    : "Nome social"}
                            </Form.Label>
                            <Form.Control
                                type="text"
                                autoComplete="nickname"
                                maxLength={100}
                                disabled={camposBloqueados}
                                placeholder="Opcional"
                                isInvalid={Boolean(errors.nomeSocial)}
                                aria-invalid={Boolean(errors.nomeSocial)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.nomeSocial
                                        ? "erro-nomeSocial"
                                        : undefined,
                                )}
                                {...register("nomeSocial")}
                            />
                            {errors.nomeSocial && (
                                <Form.Control.Feedback
                                    id="erro-nomeSocial"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.nomeSocial.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* RG: ISENTO (somente leitura) para CNPJ; opcional formatado para CPF */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-rg">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                RG
                            </Form.Label>
                            <Form.Control
                                type="text"
                                autoComplete="off"
                                maxLength={12}
                                disabled={camposBloqueados}
                                readOnly={pessoaJuridica}
                                className={
                                    pessoaJuridica ? "bg-light" : undefined
                                }
                                placeholder={
                                    pessoaJuridica
                                        ? "ISENTO"
                                        : "Opcional (ex.: 12.345.678-X)"
                                }
                                isInvalid={Boolean(errors.rg)}
                                aria-invalid={Boolean(errors.rg)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    !camposBloqueados ? "ajuda-rg" : undefined,
                                    errors.rg ? "erro-rg" : undefined,
                                )}
                                {...register("rg")}
                            />
                            {!camposBloqueados && (
                                <Form.Text
                                    id="ajuda-rg"
                                    className="text-secondary d-block"
                                >
                                    {pessoaJuridica
                                        ? "Definido automaticamente como ISENTO para Pessoa Jurídica."
                                        : "Opcional. De 5 a 12 caracteres (dígitos, ponto, hífen e X apenas no final)."}
                                </Form.Text>
                            )}
                            {errors.rg && (
                                <Form.Control.Feedback
                                    id="erro-rg"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.rg.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Data de nascimento / Data de abertura */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-data-nascimento">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                {pessoaJuridica
                                    ? "Data de abertura"
                                    : "Data de nascimento"}{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                inputMode="numeric"
                                autoComplete="bday"
                                maxLength={10}
                                disabled={camposBloqueados}
                                placeholder="dd/mm/aaaa"
                                required
                                isInvalid={Boolean(errors.dataNascimento)}
                                aria-invalid={Boolean(errors.dataNascimento)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.dataNascimento
                                        ? "erro-dataNascimento"
                                        : undefined,
                                )}
                                {...register("dataNascimento", {
                                    onChange: handleChangeData,
                                })}
                            />
                            {errors.dataNascimento && (
                                <Form.Control.Feedback
                                    id="erro-dataNascimento"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.dataNascimento.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* E-mail */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-email">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                E-mail{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="email"
                                autoComplete="email"
                                disabled={camposBloqueados}
                                placeholder="Ex.: cliente@dominio.com"
                                required
                                isInvalid={Boolean(errors.email)}
                                aria-invalid={Boolean(errors.email)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.email ? "erro-email" : undefined,
                                )}
                                {...register("email")}
                            />
                            {errors.email && (
                                <Form.Control.Feedback
                                    id="erro-email"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.email.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Renda anual */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-renda-anual">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                Renda anual (R$){" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                disabled={camposBloqueados}
                                placeholder="0,00"
                                required
                                isInvalid={Boolean(errors.rendaAnual)}
                                aria-invalid={Boolean(errors.rendaAnual)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.rendaAnual
                                        ? "erro-rendaAnual"
                                        : undefined,
                                )}
                                {...register("rendaAnual", {
                                    onChange: handleChangeMoeda,
                                })}
                            />
                            {errors.rendaAnual && (
                                <Form.Control.Feedback
                                    id="erro-rendaAnual"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.rendaAnual.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Patrimônio */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-patrimonio">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                Patrimônio (R$){" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                inputMode="numeric"
                                autoComplete="off"
                                disabled={camposBloqueados}
                                placeholder="0,00"
                                required
                                isInvalid={Boolean(errors.patrimonio)}
                                aria-invalid={Boolean(errors.patrimonio)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.patrimonio
                                        ? "erro-patrimonio"
                                        : undefined,
                                )}
                                {...register("patrimonio", {
                                    onChange: handleChangeMoeda,
                                })}
                            />
                            {errors.patrimonio && (
                                <Form.Control.Feedback
                                    id="erro-patrimonio"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.patrimonio.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Estado civil */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-estado-civil">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                Estado civil{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Select
                                required
                                disabled={camposBloqueados}
                                className={
                                    pessoaJuridica ? "bg-light" : undefined
                                }
                                isInvalid={Boolean(errors.estadoCivil)}
                                aria-invalid={Boolean(errors.estadoCivil)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    pessoaJuridica
                                        ? "ajuda-estadoCivil"
                                        : undefined,
                                    errors.estadoCivil
                                        ? "erro-estadoCivil"
                                        : undefined,
                                )}
                                {...register("estadoCivil")}
                            >
                                {pessoaJuridica ? (
                                    <option value="Não Possui">
                                        Não Possui
                                    </option>
                                ) : (
                                    <>
                                        <option value="">Selecione...</option>
                                        {ESTADOS_CIVIS_PF.map((estadoCivil) => (
                                            <option
                                                key={estadoCivil}
                                                value={estadoCivil}
                                            >
                                                {estadoCivil}
                                            </option>
                                        ))}
                                    </>
                                )}
                            </Form.Select>
                            {pessoaJuridica && (
                                <Form.Text
                                    id="ajuda-estadoCivil"
                                    className="text-secondary d-block"
                                >
                                    Fixado em “Não Possui” para Pessoa Jurídica.
                                </Form.Text>
                            )}
                            {errors.estadoCivil && (
                                <Form.Control.Feedback
                                    id="erro-estadoCivil"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.estadoCivil.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>

                    {/* Agência */}
                    <Col xs={12} md={6}>
                        <Form.Group controlId="campo-agencia">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                Agência{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Select
                                required
                                disabled={camposBloqueados}
                                isInvalid={Boolean(errors.codigoAgencia)}
                                aria-invalid={Boolean(errors.codigoAgencia)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.codigoAgencia
                                        ? "erro-codigoAgencia"
                                        : undefined,
                                )}
                                {...register("codigoAgencia")}
                            >
                                <option value="">
                                    Selecione uma agência...
                                </option>
                                {agencias.map((agencia) => (
                                    <option
                                        key={agencia.id}
                                        value={String(agencia.codigo)}
                                    >
                                        {agencia.codigo} — {agencia.nome}
                                    </option>
                                ))}
                            </Form.Select>
                            {errors.codigoAgencia && (
                                <Form.Control.Feedback
                                    id="erro-codigoAgencia"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.codigoAgencia.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>
                </Row>

                {/* ALTERADO: Substitui o campo único de endereço por um fieldset estruturado (UF -> Cidade pesquisável -> Bairro, Tipo, Logradouro e Número)
                 - Um único Form.Control para endereco livre
                 - Seis campos estruturados com carregamento sob demanda do IBGE e composição pura no Zod
                 */}
                <fieldset className="border rounded-2 p-3 mt-4">
                    <legend
                        className="float-none w-auto px-2 small text-uppercase fw-bold mb-0"
                        style={{ color: "var(--cor-primaria)" }}
                    >
                        Endereço
                    </legend>

                    <Row className="g-3">
                        {/* 1º Campo do endereço: UF */}
                        <Col xs={12} sm={4} md={3}>
                            <Form.Group controlId="campo-uf">
                                <Form.Label
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    UF{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Form.Select
                                    required
                                    disabled={camposBloqueados}
                                    isInvalid={Boolean(errors.uf)}
                                    aria-invalid={Boolean(errors.uf)}
                                    aria-describedby={combinarIdsDescricao(
                                        idAvisoBloqueio,
                                        errors.uf ? "erro-uf" : undefined,
                                    )}
                                    {...register("uf", {
                                        onChange: handleChangeUf,
                                    })}
                                >
                                    <option value="">Selecione...</option>
                                    {UFS_BRASIL.map((uf) => (
                                        <option key={uf.sigla} value={uf.sigla}>
                                            {uf.sigla} — {uf.nome}
                                        </option>
                                    ))}
                                </Form.Select>
                                {errors.uf && (
                                    <Form.Control.Feedback
                                        id="erro-uf"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.uf.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>

                        {/* 2º Campo do endereço: Cidade pesquisável carregada sob demanda */}
                        <Col xs={12} sm={8} md={5}>
                            <Form.Group>
                                <Form.Label
                                    htmlFor="campo-cidade"
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Cidade{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Controller
                                    name="cidade"
                                    control={control}
                                    render={({ field }) => (
                                        <CampoCidadePesquisavel
                                            id="campo-cidade"
                                            value={field.value}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                            inputRef={field.ref}
                                            municipios={municipiosDaUf}
                                            disabled={cidadeDesabilitada}
                                            carregando={carregandoMunicipios}
                                            isInvalid={Boolean(errors.cidade)}
                                            ariaDescribedBy={combinarIdsDescricao(
                                                idAvisoBloqueio,
                                                "ajuda-cidade",
                                                erroMunicipios
                                                    ? "erro-carregamento-municipios"
                                                    : undefined,
                                                errors.cidade
                                                    ? "erro-cidade"
                                                    : undefined,
                                            )}
                                            placeholder={
                                                !ufSelecionada
                                                    ? "Escolha a UF primeiro"
                                                    : carregandoMunicipios
                                                      ? "Carregando municípios..."
                                                      : "Digite para buscar a cidade"
                                            }
                                        />
                                    )}
                                />
                                <Form.Text
                                    id="ajuda-cidade"
                                    className="text-secondary d-block"
                                >
                                    {!ufSelecionada
                                        ? "Selecione uma UF para liberar os municípios."
                                        : carregandoMunicipios
                                          ? "Carregando municípios do IBGE..."
                                          : "Digite para filtrar e use as setas ou clique para escolher."}
                                </Form.Text>
                                {erroMunicipios && (
                                    <div
                                        id="erro-carregamento-municipios"
                                        role="alert"
                                        className="small text-danger mt-1 d-flex flex-wrap align-items-center gap-2"
                                    >
                                        <span>{erroMunicipios}</span>
                                        <Button
                                            type="button"
                                            variant="link"
                                            size="sm"
                                            className="p-0 fw-semibold"
                                            onClick={
                                                handleTentarNovamenteMunicipios
                                            }
                                        >
                                            Tentar novamente
                                        </Button>
                                    </div>
                                )}
                                {errors.cidade && (
                                    <Form.Control.Feedback
                                        id="erro-cidade"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.cidade.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>

                        {/* 3º Campo do endereço: Bairro */}
                        <Col xs={12} md={4}>
                            <Form.Group controlId="campo-bairro">
                                <Form.Label
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Bairro{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Form.Control
                                    type="text"
                                    maxLength={80}
                                    disabled={camposBloqueados}
                                    placeholder="Ex.: Centro"
                                    required
                                    isInvalid={Boolean(errors.bairro)}
                                    aria-invalid={Boolean(errors.bairro)}
                                    aria-describedby={combinarIdsDescricao(
                                        idAvisoBloqueio,
                                        errors.bairro
                                            ? "erro-bairro"
                                            : undefined,
                                    )}
                                    {...register("bairro")}
                                />
                                {errors.bairro && (
                                    <Form.Control.Feedback
                                        id="erro-bairro"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.bairro.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>

                        {/* 4º Campo do endereço: Tipo de logradouro */}
                        <Col xs={12} sm={5} md={3}>
                            <Form.Group controlId="campo-tipo-logradouro">
                                <Form.Label
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Tipo{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Form.Select
                                    required
                                    disabled={camposBloqueados}
                                    isInvalid={Boolean(errors.tipoLogradouro)}
                                    aria-invalid={Boolean(
                                        errors.tipoLogradouro,
                                    )}
                                    aria-describedby={combinarIdsDescricao(
                                        idAvisoBloqueio,
                                        errors.tipoLogradouro
                                            ? "erro-tipoLogradouro"
                                            : undefined,
                                    )}
                                    {...register("tipoLogradouro")}
                                >
                                    <option value="">Selecione...</option>
                                    {TIPOS_LOGRADOURO.map((item) => (
                                        <option
                                            key={item.valor}
                                            value={item.valor}
                                        >
                                            {item.rotulo}
                                        </option>
                                    ))}
                                </Form.Select>
                                {errors.tipoLogradouro && (
                                    <Form.Control.Feedback
                                        id="erro-tipoLogradouro"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.tipoLogradouro.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>

                        {/* 5º Campo do endereço: Nome do logradouro */}
                        <Col xs={12} sm={7} md={6}>
                            <Form.Group controlId="campo-logradouro">
                                <Form.Label
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Logradouro{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Form.Control
                                    type="text"
                                    maxLength={100}
                                    disabled={camposBloqueados}
                                    placeholder="Ex.: das Flores ou Paulista"
                                    required
                                    isInvalid={Boolean(errors.logradouro)}
                                    aria-invalid={Boolean(errors.logradouro)}
                                    aria-describedby={combinarIdsDescricao(
                                        idAvisoBloqueio,
                                        errors.logradouro
                                            ? "erro-logradouro"
                                            : undefined,
                                    )}
                                    {...register("logradouro")}
                                />
                                {errors.logradouro && (
                                    <Form.Control.Feedback
                                        id="erro-logradouro"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.logradouro.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>

                        {/* 6º Campo do endereço: Número */}
                        <Col xs={12} md={3}>
                            <Form.Group controlId="campo-numero">
                                <Form.Label
                                    className="small text-uppercase fw-semibold"
                                    style={{ color: "var(--cor-primaria)" }}
                                >
                                    Número{" "}
                                    <span
                                        className="text-danger"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </Form.Label>
                                <Form.Control
                                    type="text"
                                    maxLength={6}
                                    disabled={camposBloqueados}
                                    placeholder="Ex.: 123 ou 42B"
                                    required
                                    isInvalid={Boolean(errors.numero)}
                                    aria-invalid={Boolean(errors.numero)}
                                    aria-describedby={combinarIdsDescricao(
                                        idAvisoBloqueio,
                                        "ajuda-numero",
                                        errors.numero
                                            ? "erro-numero"
                                            : undefined,
                                    )}
                                    {...register("numero")}
                                />
                                <Form.Text
                                    id="ajuda-numero"
                                    className="text-secondary d-block"
                                >
                                    1 a 6 caracteres, começando por dígito.
                                </Form.Text>
                                {errors.numero && (
                                    <Form.Control.Feedback
                                        id="erro-numero"
                                        type="invalid"
                                        className="d-block"
                                    >
                                        {errors.numero.message}
                                    </Form.Control.Feedback>
                                )}
                            </Form.Group>
                        </Col>
                    </Row>
                </fieldset>

                <div
                    className="rounded-2 border bg-light px-3 py-2 mt-4 small"
                    style={{ color: "var(--cor-texto-secundario)" }}
                >
                    O cadastro fica salvo apenas em memória na sessão atual até
                    que a página seja recarregada.
                </div>

                <div className="d-flex flex-wrap gap-2 mt-3 pt-2 border-top">
                    <Button
                        type="submit"
                        variant="primary"
                        className="fw-semibold"
                        disabled={isSubmitting || camposBloqueados}
                        aria-describedby={idAvisoBloqueio}
                    >
                        {isSubmitting ? "Cadastrando..." : "Cadastrar cliente"}
                    </Button>

                    <Link
                        to="/"
                        className="btn btn-outline-secondary fw-semibold"
                    >
                        Cancelar
                    </Link>
                </div>
            </Form>
        </section>
    );
}
