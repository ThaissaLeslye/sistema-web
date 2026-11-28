import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, type ChangeEvent } from "react";
import { Alert, Button, Col, Form, InputGroup, Row } from "react-bootstrap";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useDadosBancarios } from "../hooks/useDadosBancarios";
import {
    criarEsquemaNovoCliente,
    type NovoClienteFormInput,
    type NovoClienteFormOutput,
} from "../utils/clienteSchema";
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

    const esquema = useMemo(
        () =>
            criarEsquemaNovoCliente({
                clientesExistentes: clientes,
                agenciasDisponiveis: agencias,
            }),
        [clientes, agencias],
    );

    const {
        register,
        handleSubmit,
        control,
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
            endereco: "",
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

    const tipoPessoa = derivarTipoPessoa(documentoAtual);
    const pessoaJuridica = tipoPessoa === "juridica";
    const camposBloqueados = tipoPessoa === "indefinido";
    const idAvisoBloqueio = camposBloqueados
        ? "aviso-campos-bloqueados"
        : undefined;
    const possuiErros = submitCount > 0 && Object.keys(errors).length > 0;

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

                    {/* Endereço */}
                    <Col xs={12}>
                        <Form.Group controlId="campo-endereco">
                            <Form.Label
                                className="small text-uppercase fw-semibold"
                                style={{ color: "var(--cor-primaria)" }}
                            >
                                Endereço completo{" "}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </Form.Label>
                            <Form.Control
                                type="text"
                                autoComplete="street-address"
                                disabled={camposBloqueados}
                                placeholder="Ex.: Av. Vitória, 1000 - Centro, Vitória/ES"
                                required
                                isInvalid={Boolean(errors.endereco)}
                                aria-invalid={Boolean(errors.endereco)}
                                aria-describedby={combinarIdsDescricao(
                                    idAvisoBloqueio,
                                    errors.endereco
                                        ? "erro-endereco"
                                        : undefined,
                                )}
                                {...register("endereco")}
                            />
                            {errors.endereco && (
                                <Form.Control.Feedback
                                    id="erro-endereco"
                                    type="invalid"
                                    className="d-block"
                                >
                                    {errors.endereco.message}
                                </Form.Control.Feedback>
                            )}
                        </Form.Group>
                    </Col>
                </Row>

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
