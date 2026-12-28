# Checklist de teste manual (sdd-vault 0.0.12)

Abra sempre uma **sessão nova**, para carregar a versão instalada. Siga os cenários na ordem.

> **`git init` é obrigatório em todo repo novo**, como primeiro passo. O plugin reconhece um repo pela pasta `.git`:
> - num vault de **um repo só**, sem `.git` o plugin acha que o vault tem vários repos e não encontra o repo, então não há avisos nem `update-vault`;
> - num vault de **vários repos**, um repo novo sem `.git` fica invisível até passar pelo `setup-sdd-vault`, que é justamente o caso que os avisos deveriam pegar;
> - as skills do Matt também contam com o git (o `/implement` faz commits).

## 1. Setup do zero, com vários repos

1. Crie uma pasta-mãe e, dentro dela, a pasta do repo. Rode `git init -b main` no repo.
2. Dentro do repo, rode `/setup-matt-pocock-skills`.
3. Na pasta-mãe, rode `/sdd-vault:setup-sdd-vault`.

- [ ] Ela não pergunta o SDD, porque só existe um perfil, e diz qual está usando.
- [ ] A pergunta do layout não tem opção marcada como "Recommended".
- [ ] Nenhuma pergunta aparece com uma opção só.
- [ ] Antes de esconder as pastas de código, ela mostra a lista e pergunta.
- [ ] Nada é criado **acima** da pasta-mãe.

## 2. Ordem errada (de propósito)

- [ ] Abra uma sessão **dentro do repo** e peça o setup com vários repos. Ela deve parar e explicar que precisa da pasta-mãe.
- [ ] Rode o `/setup-matt-pocock-skills` na **pasta-mãe**. Ela deve avisar antes de fazer perguntas.

## 3. Aviso no início da sessão

1. Acrescente um repo novo (`git init -b main`) e rode só o `/setup-matt-pocock-skills` nele, **sem** o `setup-sdd-vault`.
2. Abra uma sessão **dentro desse repo**.

- [ ] O agente avisa logo de cara que o repo está fora do formato e manda rodar `/sdd-vault:update-vault` na pasta do vault.
- [ ] Uma sessão aberta na **pasta do vault** mostra um resumo com uma linha por repo com problema.
- [ ] Num vault todo em dia, **nenhum** aviso aparece.

## 4. Aviso ao gravar

- [ ] No repo novo, rode o `/to-spec` ou peça uma spec. Ela vai para `.scratch/`, e o hook avisa **uma vez só** na sessão.
- [ ] O aviso não bloqueia nada.

## 5. `update-vault`

Na pasta do vault, rode `/sdd-vault:update-vault`.

- [ ] Ela mostra um plano por repo antes de mexer em qualquer coisa.
- [ ] Ela pergunta só o que falta do repo novo (nome, slug, feature e pastas de código) e pede **uma** confirmação.
- [ ] No fim, todos os repos aparecem em dia, menos os sem SDD.
- [ ] Rodando de novo, ela diz que está tudo em dia e não muda nada.
- [ ] Os repos que já existiam continuam com a escolha de pastas de código que tinham.

## 6. Blocos apagados pelo setup do Matt

- [ ] Rode o `/setup-matt-pocock-skills` de novo num repo que já estava configurado. Depois, abra uma sessão nele, e o aviso deve aparecer.
- [ ] O `update-vault` recoloca os blocos. Confira em `docs/agents/issue-tracker.md` que só o trecho entre os marcadores `sdd-vault` mudou.

## 7. No Obsidian

- [ ] Abra a pasta do vault no Obsidian. As specs e os tickets aparecem, e não ficam presos em `.scratch/`.
- [ ] Se você escolheu esconder as pastas de código, `src/` e as outras somem do explorador.
- [ ] O grafo liga Hub, projeto, spec e tickets.

## 8. Converter arquivos de antes do setup

Use um repo que já tinha specs, tickets ou ADRs antes do setup, com tudo commitado.

- [ ] No fim do setup, e também no fim do `/honeyspec:update-vault`, o agente diz quantos arquivos de cada tipo achou e cita `/honeyspec:convert-existing`. Ele não pergunta se deve converter e não converte nada.
- [ ] Num repo sem arquivos antigos, ele não fala do assunto.
- [ ] Na pasta do vault, `/honeyspec:convert-existing` mostra o plano inteiro e pede **uma** confirmação. Os bloqueios escritos em prosa aparecem como palpites, com o texto original.
- [ ] Com uma alteração sem commit num desses arquivos, ela recusa, diz quais são e não muda nada.
- [ ] Depois de confirmar, os arquivos saem de `.scratch/`, a checagem das notas não reclama e nada é commitado.
- [ ] O `git diff` não mostra texto perdido.
- [ ] No Obsidian, as notas convertidas aparecem no explorador e no grafo, ligadas à nota do projeto.
- [ ] Rodando de novo, ela diz que não há nada a converter.

## Quando algo der errado, anote

- a mensagem exata, ou um print;
- a pasta onde a sessão estava aberta;
- qual opção você escolheu em cada pergunta.
