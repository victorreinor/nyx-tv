// Fire TV: o controle não tem teclas coloridas. O botão ☰ abre as ações que a tela mostra na legenda.
import { dispatchKey } from '../app/focus';
import { t } from '../app/i18n';
import type { KeyName } from '../app/keys';
import { OptionList, type OptionItem } from './controls';
import { Modal } from './overlays';

/** Ações da legenda visível agora. Só roda ao apertar ☰ (mede o layout). */
export function visibleActions(): OptionItem[] {
  const out: OptionItem[] = [];
  const all = document.querySelectorAll<HTMLElement>('.colorkeys [data-color]');
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    // tela escondida mede zero
    if (el.offsetWidth > 0) out.push({ id: el.getAttribute('data-color')!, label: el.textContent || '' });
  }
  return out;
}

export function ActionsMenu(props: { actions: OptionItem[]; onClose: () => void }) {
  return (
    <Modal title={t('player.options')} onClose={props.onClose} width={560}>
      <OptionList
        autofocus
        items={() => props.actions}
        onKey={(k) => (k === 'menu' ? (props.onClose(), true) : false)}
        onSelect={(id) => {
          props.onClose();
          // depois de o foco voltar para a tela
          setTimeout(() => dispatchKey(id as KeyName), 0);
        }}
      />
    </Modal>
  );
}
