import {AccountLoading} from "@/components/account/AccountLoading";

/** Enquanto a tela da conta confere a sessão: o cartão com o spinner, na mesma medida, sem piscar o formulário. */
export function AccountPageFallback() {
    return <AccountLoading/>;
}
