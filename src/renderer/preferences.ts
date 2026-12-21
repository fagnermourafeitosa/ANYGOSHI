import type { Preferences } from '../ipc';
import type { Settings } from '../usage';
import type { KnownOwner } from '../company/who';

export async function bindPreferences(apply: (settings: Settings) => void, onOwner: (known: KnownOwner) => void): Promise<void> {
  const api = window.anygoshi;
  const dialog = document.querySelector('dialog')!;
  const form = dialog.querySelector('form')!;
  const error = dialog.querySelector('output')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const facts = dialog.querySelector('#facts')!;
  apply((await api.preferences()).settings);

  function showFacts(data: Preferences): void {
    facts.replaceChildren();
    if (!data.facts.length) facts.textContent = 'Ainda não guardei fatos.';
    for (const fact of data.facts) {
      const row = document.createElement('div');
      const text = document.createElement('textarea');
      text.maxLength = 500;
      text.value = fact.text;
      text.setAttribute('aria-label', 'Fato guardado');
      let confirming = false;
      for (const remove of [false, true]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = remove ? 'Esquecer' : 'Atualizar';
        button.onclick = async () => {
          if (remove && !confirming) {
            confirming = true;
            button.textContent = 'Confirmar?';
            return;
          }
          try {
            const fresh = await api.editFact(fact.id, remove ? null : text.value);
            if (remove) row.remove();
            else button.textContent = 'Atualizado';
            if (!fresh.facts.length) showFacts(fresh);
          } catch { error.textContent = 'Confira o texto e tente outra vez.'; }
        };
        row.append(button);
      }
      row.prepend(text);
      facts.append(row);
    }
  }

  function showOwner(owner: Preferences['owner']): void {
    const line = dialog.querySelector('#owner span')!;
    const forget = dialog.querySelector<HTMLButtonElement>('#owner button')!;
    line.textContent = owner
      ? `${owner.name} · ${owner.face ? `conheço seu rosto desde ${new Date(owner.since).toLocaleDateString('pt-BR')}` : 'ainda não guardei seu rosto'}`
      : 'Ainda não sei quem é você. Pergunto quando abrir de novo.';
    forget.hidden = !owner;
    forget.textContent = 'Esquecer meu rosto';
    let confirming = false;
    forget.onclick = async () => {
      if (!confirming) {
        confirming = true;
        forget.textContent = 'Confirmar?';
        return;
      }
      try {
        onOwner(await api.forgetOwner());
        showOwner(undefined);
      } catch { error.textContent = 'Não consegui esquecer. Tente outra vez.'; }
    };
  }

  async function open(): Promise<void> {
    if (dialog.open) return;
    const data = await api.preferences();
    const { settings } = data;
    for (const key of ['offline', 'camera', 'interrupt'] as const) field(key).checked = settings[key];
    for (const key of ['limit', 'wake', 'voice', 'recognition'] as const) field(key).value = String(settings[key]);
    dialog.querySelector<HTMLOptGroupElement>('optgroup')!.disabled = !data.kokoro;
    dialog.querySelector<HTMLOptionElement>('option[value=whisper]')!.disabled = !data.whisper;
    const s = data.stats;
    dialog.querySelector('#usage')!.textContent =
      'Hoje · ' + (s.chat + s.dev + s.summary) + ' de ' + settings.limit + ' chamadas\n' +
      s.chat + ' conversa · ' + s.dev + ' dev · ' + s.summary + ' resumo\n' +
      'Tokens · ' + s.input + ' entrada · ' + s.output + ' saída\nCache · ' + s.read + ' lidos · ' + s.write + ' gravados';
    error.textContent = '';
    showFacts(data);
    showOwner(data.owner);
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  form.onsubmit = async event => {
    event.preventDefault();
    try {
      const data = await api.saveSettings({
        offline: field('offline').checked, camera: field('camera').checked, interrupt: field('interrupt').checked,
        limit: field('limit').valueAsNumber, wake: field('wake').value,
        recognition: field('recognition').value as Settings['recognition'], voice: field('voice').value as Settings['voice'],
      });
      apply(data.settings);
      dialog.close();
    } catch { error.textContent = 'Confira o limite e use apenas letras na ativação.'; }
  };
  dialog.querySelector('button')!.onclick = () => dialog.close();
  dialog.onclose = () => facts.replaceChildren();
  document.querySelector<HTMLButtonElement>('#preferences')!.onclick = open;
  document.addEventListener('keydown', event => {
    if (event.key === ',' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); void open(); }
  });
}
