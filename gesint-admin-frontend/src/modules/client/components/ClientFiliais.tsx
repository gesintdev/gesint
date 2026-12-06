"use client";

import { Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { BRAZIL_UF_OPTIONS } from "@/modules/client/lib/brazil-states";
import { parsePhoneValues, statusLabel } from "@/modules/client/lib/client.mapper";
import { lookupCnpj } from "@/modules/client/lib/cnpj-lookup";
import { addressService } from "@/modules/client/services/address.service";
import type { ClientBranch } from "@/modules/clientbranch/dto/clientbranch.dto";
import { clientBranchService } from "@/modules/clientbranch/services/clientbranch.service";
import { AdminBadge } from "@/shared/components/ui/admin/AdminBadge";
import { AdminBtn } from "@/shared/components/ui/admin/AdminBtn";
import { AdminDataGrid } from "@/shared/components/ui/admin/AdminDataGrid";
import { AdminInput, AdminSelect } from "@/shared/components/ui/admin/AdminField";
import { AdminModal } from "@/shared/components/ui/admin/AdminModal";
import { AdminMultiValue, type AdminMultiValueHandle } from "@/shared/components/ui/admin/AdminMultiValue";
import { AdminSearchBar } from "@/shared/components/ui/admin/AdminSearchBar";
import { AdminFormGrid, AdminSection } from "@/shared/components/ui/admin/AdminSection";
import { ExceptionCapture } from "@/shared/exceptions/exception-capture";
import { maskCep } from "@/shared/lib/input/cep";
import { isValidCnpj, maskCnpj } from "@/shared/lib/input/cnpj";
import { digitsOnly } from "@/shared/lib/input/digits";
import { maskSinglePhone } from "@/shared/lib/input/phone";
import { SystemAlert } from "@/shared/system-alert";
import { DataType } from "@/shared/types/data-type";

type BranchForm = {
    legalName: string;
    tradeName: string;
    cnpj: string;
    sortOrder: string;
    stateRegistration: string;
    municipalRegistration: string;
    email: string;
    phones: string;
    zipCode: string;
    street: string;
    number: string;
    complement: string;
    district: string;
    city: string;
    stateCode: string;
};

const emptyForm = (): BranchForm => ({
    legalName: "",
    tradeName: "",
    cnpj: "",
    sortOrder: "0",
    stateRegistration: "",
    municipalRegistration: "",
    email: "",
    phones: "",
    zipCode: "",
    street: "",
    number: "",
    complement: "",
    district: "",
    city: "",
    stateCode: "",
});

const toForm = (branch: ClientBranch): BranchForm => ({
    legalName: branch.legalName ?? "",
    tradeName: branch.tradeName ?? "",
    cnpj: branch.cnpj ?? "",
    sortOrder: String(branch.sortOrder ?? 0),
    stateRegistration: branch.stateRegistration ?? "",
    municipalRegistration: branch.municipalRegistration ?? "",
    email: branch.email ?? "",
    phones: parsePhoneValues(branch.phone).join("; "),
    zipCode: branch.zipCode ?? "",
    street: branch.street ?? "",
    number: branch.number ?? "",
    complement: branch.complement ?? "",
    district: branch.district ?? "",
    city: branch.city ?? "",
    stateCode: branch.stateCode ?? "",
});

/**
 * Cadastro das filiais do cliente, sempre filhas da matriz.
 *
 * A matriz nao aparece aqui: ela e o proprio cadastro de Dados Basicos. Um cliente sem nenhuma
 * linha nesta aba opera com estabelecimento unico e nem chega a ver o seletor de filial.
 *
 * Cada filial vira uma company no schema do tenant, que e a dimensao usada para escopar dados e
 * permissoes.
 */
export function ClientFiliais({ clientId }: { clientId: string }) {
    const [branches, setBranches] = useState<ClientBranch[]>([]);
    const [search, setSearch] = useState("");
    const [selected, setSelected] = useState<ClientBranch | null>(null);
    const [modalOpen, setModalOpen] = useState(false);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState<BranchForm>(emptyForm());
    const [saving, setSaving] = useState(false);
    const [lookingUpCnpj, setLookingUpCnpj] = useState(false);
    const [lookingUpCep, setLookingUpCep] = useState(false);
    const [cnpjNotFoundOpen, setCnpjNotFoundOpen] = useState(false);
    const phonesFieldRef = useRef<AdminMultiValueHandle>(null);
    const lastCnpjLookupRef = useRef("");
    const lastCepLookupRef = useRef("");

    const load = useCallback(async () => {
        try {
            setBranches(await clientBranchService.getByClientId(clientId));
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao carregar filiais." });
        }
    }, [clientId]);

    useEffect(() => {
        void load();
    }, [load]);

    const term = search.toLowerCase();
    const filtered = branches.filter(
        (branch) =>
            branch.legalName.toLowerCase().includes(term) ||
            (branch.tradeName ?? "").toLowerCase().includes(term) ||
            branch.cnpj.includes(term.replace(/\D/g, "")),
    );

    const updateForm = <K extends keyof BranchForm>(key: K, value: BranchForm[K]) => {
        setForm((prev) => ({ ...prev, [key]: value }));
    };

    const openCreate = () => {
        setCreating(true);
        setSelected(null);
        setForm(emptyForm());
        lastCnpjLookupRef.current = "";
        lastCepLookupRef.current = "";
        setModalOpen(true);
    };

    const openEdit = (branch: ClientBranch) => {
        setCreating(false);
        setSelected(branch);
        setForm(toForm(branch));
        lastCnpjLookupRef.current = digitsOnly(branch.cnpj);
        lastCepLookupRef.current = digitsOnly(branch.zipCode ?? "");
        setModalOpen(true);
    };

    const applyCnpjResult = (result: Awaited<ReturnType<typeof lookupCnpj>>) => {
        if (!result) return;
        if (result.zipCode) {
            lastCepLookupRef.current = digitsOnly(result.zipCode);
        }
        setForm((prev) => ({
            ...prev,
            cnpj: result.document,
            tradeName: result.name || prev.tradeName,
            legalName: result.legalName || prev.legalName,
            street: result.street || prev.street,
            number: result.number || prev.number,
            complement: result.complement || prev.complement,
            district: result.district || prev.district,
            city: result.city || prev.city,
            stateCode: result.stateCode || prev.stateCode,
            zipCode: result.zipCode || prev.zipCode,
            email: result.contactEmail || prev.email,
            phones: result.phones.length ? result.phones.join("; ") : prev.phones,
        }));
    };

    const handleCnpjLookup = async (digits: string) => {
        if (digits.length !== 14 || digits === lastCnpjLookupRef.current) return;
        lastCnpjLookupRef.current = digits;
        setLookingUpCnpj(true);
        try {
            if (!isValidCnpj(digits)) {
                toast.error("CNPJ inválido.");
                return;
            }
            const result = await lookupCnpj(digits);
            if (!result) {
                setCnpjNotFoundOpen(true);
                return;
            }
            applyCnpjResult(result);
            toast.success("Dados do CNPJ preenchidos automaticamente.");
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao consultar CNPJ." });
            lastCnpjLookupRef.current = "";
        } finally {
            setLookingUpCnpj(false);
        }
    };

    const onCnpjChange = (value: string) => {
        const digits = digitsOnly(value).slice(0, 14);
        updateForm("cnpj", digits);
        if (digits.length < 14) {
            lastCnpjLookupRef.current = "";
            return;
        }
        void handleCnpjLookup(digits);
    };

    const handleCepLookup = async (digits: string) => {
        if (digits.length !== 8 || digits === lastCepLookupRef.current) return;
        lastCepLookupRef.current = digits;
        setLookingUpCep(true);
        try {
            const address = await addressService.findByPostalCode(digits);
            setForm((prev) => ({
                ...prev,
                zipCode: address.zipCode || prev.zipCode,
                street: address.street || prev.street,
                complement: address.complement || prev.complement,
                district: address.district || prev.district,
                city: address.city || prev.city,
                stateCode: address.stateCode || prev.stateCode,
            }));
            toast.success("Endereço preenchido pelo CEP.");
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao consultar CEP." });
            lastCepLookupRef.current = "";
        } finally {
            setLookingUpCep(false);
        }
    };

    const onZipCodeChange = (value: string) => {
        const digits = digitsOnly(value).slice(0, 8);
        updateForm("zipCode", digits);
        if (digits.length < 8) {
            lastCepLookupRef.current = "";
            return;
        }
        void handleCepLookup(digits);
    };

    const save = async () => {
        const phones = phonesFieldRef.current?.flush() ?? form.phones;
        const tradeName = form.tradeName.trim();
        const legalName = form.legalName.trim() || tradeName;
        const cnpjDigits = digitsOnly(form.cnpj);
        if (!tradeName) {
            toast.error("Informe o Nome Fantasia.");
            return;
        }
        if (cnpjDigits.length !== 14 || !isValidCnpj(cnpjDigits)) {
            toast.error("CNPJ inválido.");
            return;
        }
        setSaving(true);
        try {
            const payload = {
                clientId,
                legalName,
                tradeName,
                cnpj: cnpjDigits,
                sortOrder: Number(form.sortOrder) || 0,
                stateRegistration: form.stateRegistration.trim() || undefined,
                municipalRegistration: form.municipalRegistration.trim() || undefined,
                email: form.email.trim() || undefined,
                phone: phones.trim() || undefined,
                zipCode: form.zipCode.trim() || undefined,
                street: form.street.trim() || undefined,
                number: form.number.trim() || undefined,
                complement: form.complement.trim() || undefined,
                district: form.district.trim() || undefined,
                city: form.city.trim() || undefined,
                stateCode: form.stateCode.trim().toUpperCase() || undefined,
            };
            if (creating) {
                await clientBranchService.create(payload);
                toast.success("Filial cadastrada.");
            } else if (selected) {
                await clientBranchService.update(selected.id, payload);
                toast.success("Filial atualizada.");
            }
            setModalOpen(false);
            await load();
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao salvar filial." });
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!selected || creating) return;
        const confirmed = await SystemAlert.confirm({
            title: "Excluir filial",
            message:
                "A filial será removida do cadastro e inativada no ambiente do cliente. Os dados já lançados nela continuam existindo. Deseja continuar?",
            confirmLabel: "Excluir",
            cancelLabel: "Cancelar",
        });
        if (!confirmed) return;
        try {
            await clientBranchService.remove(selected.id);
            toast.success("Filial excluída.");
            setModalOpen(false);
            await load();
        } catch (err) {
            ExceptionCapture.handle(err, { fallbackMessage: "Falha ao excluir filial." });
        }
    };

    return (
        <>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                <AdminSearchBar value={search} onChange={setSearch} placeholder="Pesquisar filial..." />
                <AdminBtn icon={<Plus size={13} />} size="sm" onClick={openCreate}>
                    Nova Filial
                </AdminBtn>
            </div>
            <div style={{ fontSize: 11, color: "var(--ga-text-subtle)", marginBottom: 8 }}>
                Duplo clique para editar. A matriz é o cadastro de Dados Básicos; liste aqui apenas os
                estabelecimentos filiados a ela.
            </div>
            <AdminDataGrid
                cols={[
                    { key: "legalName", label: "Razão Social", dataType: DataType.STRING },
                    { key: "tradeName", label: "Nome Fantasia", dataType: DataType.STRING },
                    { key: "cnpj", label: "CNPJ", width: 150, dataType: DataType.CNPJ },
                    { key: "city", label: "Cidade", width: 140, dataType: DataType.STRING },
                    {
                        key: "status",
                        label: "Status",
                        width: 90,
                        render: (value) => <AdminBadge status={statusLabel(String(value))} />,
                    },
                ]}
                rows={filtered as unknown as Record<string, unknown>[]}
                onDoubleClick={(row) => openEdit(row as unknown as ClientBranch)}
                emptyMsg="Nenhuma filial cadastrada. O cliente opera apenas com a matriz e não vê o seletor de filial."
            />

            <AdminModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={creating ? "Nova filial" : (selected?.tradeName ?? selected?.legalName ?? "Filial")}
            >
                <AdminSection title="Dados do Cliente">
                    <AdminFormGrid cols={3}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <AdminInput
                                label="CNPJ"
                                value={maskCnpj(form.cnpj)}
                                onChange={onCnpjChange}
                                placeholder="00.000.000/0000-00"
                                required
                            />
                            <div style={{ fontSize: 11, color: "var(--ga-text-muted)", lineHeight: 1.35 }}>
                                {lookingUpCnpj ? "Consultando CNPJ..." : "Busca de dados automática."}
                            </div>
                        </div>
                        <AdminInput
                            label="Nome Fantasia"
                            value={form.tradeName}
                            onChange={(value) => updateForm("tradeName", value)}
                            required
                        />
                        <AdminInput
                            label="Razão Social"
                            value={form.legalName}
                            onChange={(value) => updateForm("legalName", value)}
                        />
                        <div style={{ gridColumn: "span 3" }}>
                            <AdminFormGrid cols={2}>
                                <AdminInput
                                    label="Email"
                                    value={form.email}
                                    onChange={(value) => updateForm("email", value)}
                                    type="email"
                                />
                                <AdminMultiValue
                                    ref={phonesFieldRef}
                                    label="Telefones"
                                    value={form.phones}
                                    onChange={(value) => updateForm("phones", value)}
                                    placeholder="Digite e pressione Tab"
                                    maskValue={maskSinglePhone}
                                />
                            </AdminFormGrid>
                        </div>
                    </AdminFormGrid>
                </AdminSection>

                <AdminSection title="Endereço">
                    <AdminFormGrid cols={3}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                            <AdminInput
                                label="CEP"
                                value={maskCep(form.zipCode)}
                                onChange={onZipCodeChange}
                                placeholder="00000-000"
                                disabled={lookingUpCep}
                            />
                            <div style={{ fontSize: 11, color: "var(--ga-text-muted)", lineHeight: 1.35 }}>
                                {lookingUpCep ? "Consultando CEP..." : "Busca automática ao completar 8 dígitos."}
                            </div>
                        </div>
                        <AdminSelect
                            label="UF"
                            value={form.stateCode}
                            onChange={(value) => updateForm("stateCode", value)}
                            options={BRAZIL_UF_OPTIONS}
                        />
                        <AdminInput
                            label="Cidade"
                            value={form.city}
                            onChange={(value) => updateForm("city", value)}
                        />
                        <div style={{ gridColumn: "span 2" }}>
                            <AdminInput
                                label="Logradouro"
                                value={form.street}
                                onChange={(value) => updateForm("street", value)}
                            />
                        </div>
                        <AdminInput
                            label="Número"
                            value={form.number}
                            onChange={(value) => updateForm("number", value)}
                        />
                        <AdminInput
                            label="Bairro"
                            value={form.district}
                            onChange={(value) => updateForm("district", value)}
                        />
                        <div style={{ gridColumn: "span 2" }}>
                            <AdminInput
                                label="Complemento"
                                value={form.complement}
                                onChange={(value) => updateForm("complement", value)}
                            />
                        </div>
                    </AdminFormGrid>
                </AdminSection>

                <div style={{ display: "flex", gap: 8 }}>
                    <AdminBtn onClick={() => void save()} disabled={saving || lookingUpCnpj || lookingUpCep}>
                        {saving ? "Salvando..." : "Salvar"}
                    </AdminBtn>
                    <AdminBtn variant="secondary" onClick={() => setModalOpen(false)}>
                        Cancelar
                    </AdminBtn>
                    {!creating ? (
                        <AdminBtn variant="secondary" icon={<Trash2 size={12} />} onClick={() => void remove()}>
                            Excluir
                        </AdminBtn>
                    ) : null}
                </div>
            </AdminModal>

            <AdminModal
                open={cnpjNotFoundOpen}
                onClose={() => setCnpjNotFoundOpen(false)}
                title="Dados não encontrados"
            >
                <p style={{ margin: "0 0 16px", fontSize: 13, color: "var(--ga-text)", lineHeight: 1.5 }}>
                    Não encontramos dados para este CNPJ na base pública. Você pode preencher o cadastro
                    manualmente ou cancelar o cadastro.
                </p>
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                    <AdminBtn
                        variant="secondary"
                        onClick={() => {
                            setCnpjNotFoundOpen(false);
                            setModalOpen(false);
                        }}
                    >
                        Cancelar cadastro
                    </AdminBtn>
                    <AdminBtn onClick={() => setCnpjNotFoundOpen(false)}>
                        Inserir manualmente
                    </AdminBtn>
                </div>
            </AdminModal>
        </>
    );
}
