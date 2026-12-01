import type {
    JobPositionBehavioralTraitKey,
    JobPositionBehavioralTraits,
} from "@/modules/dp/organization/jobposition/behavioralprofile/dto/job-position-behavioral-profile.dto";

export type JobPositionBehavioralTraitOption = {
    key: JobPositionBehavioralTraitKey;
    label: string;
    /** Polo do 0. */
    minLabel: string;
    /** Polo do 100. */
    maxLabel: string;
};

/** Ordem e rótulos dos traços na tela. O backend guarda cada um de 0 a 100. */
export const JOB_POSITION_BEHAVIORAL_TRAITS: readonly JobPositionBehavioralTraitOption[] = [
    { key: "decisionMaking", label: "Tomada de decisão", minLabel: "Cauteloso", maxLabel: "Destemido" },
    { key: "workPace", label: "Ritmo de trabalho", minLabel: "Calmo", maxLabel: "Dinâmico" },
    { key: "workStyle", label: "Estilo de atuação", minLabel: "Concentrado", maxLabel: "Multitarefas" },
    { key: "autonomy", label: "Autonomia", minLabel: "Prefere orientação", maxLabel: "Toma iniciativa" },
    { key: "riskManagement", label: "Gestão de riscos", minLabel: "Evita riscos", maxLabel: "Assume riscos" },
    { key: "socialInteraction", label: "Interação social", minLabel: "Introvertido", maxLabel: "Extrovertido" },
    { key: "communication", label: "Comunicação", minLabel: "Formal", maxLabel: "Informal" },
    { key: "relationship", label: "Relacionamento", minLabel: "Crítico", maxLabel: "Amigável" },
    {
        key: "motivation",
        label: "Motivação",
        minLabel: "Realização pelo trabalho",
        maxLabel: "Realização pelos relacionamentos",
    },
];

/** Cargo sem perfil começa no meio de todas as escalas (mesmo default da migration). */
export const JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT = 50;

export function emptyBehavioralTraits(): JobPositionBehavioralTraits {
    return {
        decisionMaking: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        workPace: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        workStyle: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        autonomy: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        riskManagement: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        socialInteraction: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        communication: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        relationship: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
        motivation: JOB_POSITION_BEHAVIORAL_TRAIT_DEFAULT,
    };
}

/** Extrai só os traços (sem id, auditoria etc.) para comparar e enviar. */
export function pickBehavioralTraits(source: JobPositionBehavioralTraits): JobPositionBehavioralTraits {
    const traits = emptyBehavioralTraits();
    for (const { key } of JOB_POSITION_BEHAVIORAL_TRAITS) {
        traits[key] = source[key];
    }
    return traits;
}

export function sameBehavioralTraits(a: JobPositionBehavioralTraits, b: JobPositionBehavioralTraits): boolean {
    return JOB_POSITION_BEHAVIORAL_TRAITS.every(({ key }) => a[key] === b[key]);
}
