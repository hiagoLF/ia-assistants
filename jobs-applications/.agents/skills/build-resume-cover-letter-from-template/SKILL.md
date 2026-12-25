---
name: build-resume-cover-letter-from-template
description: Gerar PDFs de resume e cover letter a partir dos templates HTML de Hiago Leão com WeasyPrint e verificar automaticamente o limite de páginas.
---

# Build resume and cover letter from template

Use os templates desta skill para renderizar conteúdos já preparados. Se precisar consultar as fontes, use `resume-original.md` e, quando houver carta, `cover-letter-original.md`, na pasta `../../../references/`. Aplique as correções explícitas mais recentes. Templates e fixtures preservam a aparência e o texto histórico.

## Templates e fidelidade

- `assets/resume.html` e `assets/cover-letter.html`: templates de fluxo para conteúdo adaptado, com estilos em `assets/style.css`.
- `assets/source-resume.html` e `assets/source-cover-letter.html`: reproduções HTML de referência dos anexos, com tipografia e coordenadas medidas dos PDFs. Use apenas para comparar o visual original; posições fixas não devem ser usadas para uma candidatura de texto variável.
- `assets/source-resume.json` e `assets/source-cover-letter.json`: fixtures com o conteúdo original, exclusivamente para verificar o renderer. A fixture da carta mantém inclusive a afirmação antiga de engajamento 4×; ela não pode passar para candidaturas novas. A correção autorizada é consumo de materiais 5× maior.
- Leia [references/layout.md](references/layout.md) quando precisar ajustar o visual; leia [references/input-schema.md](references/input-schema.md) antes de preparar a entrada JSON.

Não substitua o layout por outro design. Preserve A4 medido em 596×842pt, coluna única, margens, hierarquia, linhas divisórias, contatos clicáveis, estilos de corpo e listas do original. Conteúdo variável flui naturalmente; as reproduções de referência preservam os originais separadamente. Não achate páginas em imagens.

O resume tem limite de **2 páginas e 5.000 caracteres de texto exibido**, contando títulos, contatos e espaços normalizados. O orçamento de caracteres arredonda para baixo a média de 5.092 caracteres de 36 currículos de duas páginas. A carta tem limite padrão de 1 página. Para resumes adaptados, aplique as regras de conteúdo da skill `fit-resume-for-job` antes de renderizar.

O campo `headline` pode ser definido independentemente no resume e na cover letter: **Senior Frontend Software Engineer** para foco frontend ou **Senior Software Engineer** para foco fullstack/engenharia de software mais ampla, conforme a skill de adaptação. A mesma adaptação se aplica aos cargos históricos em `jobs[].title` e às menções a cargos na carta, conforme autorizado pelo usuário. Na carta, `headline` é opcional e aparece abaixo do nome quando informado; o título de seção “Cover Letter” permanece. Mantenha as transcrições e fixtures originais intactas.

## Procedimento

1. Verifique `weasyprint` e `pdfinfo`. Se faltar algum, instale conforme [references/commands.md](references/commands.md), respeitando as permissões do ambiente. Os comandos CLI foram pesquisados e testados em subagente antes da criação desta skill; não precisa repetir a delegação a cada execução.
2. Prepare JSON de entrada numa pasta temporária conforme o [schema](references/input-schema.md). Para conteúdo adaptado, siga a skill `fit-resume-for-job`. Obtenha caminhos provisórios inéditos com `../fit-resume-for-job/scripts/new_run.py --company EMPRESA --job VAGA --kind resume` (ou `--kind cover-letter`).
3. Execute o helper por documento, substituindo os caminhos absolutos conforme a instalação:

```bash
python3 /caminho/build-resume-cover-letter-from-template/scripts/render.py \
  --kind resume --data /temporario/resume.json \
  --output /caminho/jobs-applications/generated/empresa/vaga/resume-IDENTIFICADOR.pdf --max-pages 2
python3 /caminho/build-resume-cover-letter-from-template/scripts/render.py \
  --kind cover-letter --data /temporario/cover-letter.json \
  --output /caminho/jobs-applications/generated/empresa/vaga/cover-letter-IDENTIFICADOR.pdf --max-pages 1
```

4. O helper verifica o orçamento de caracteres do resume antes de renderizar. Renderiza o resume em fonte fixa e usa `pdfinfo` para contar as páginas. A saída aprovada informa o caminho e a contagem. A carta conserva o ajuste automático de fontes.
5. Se o resume retornar `CHARACTER_LIMIT` ou `OVERFLOW`, faça um único ajuste no JSON. Encurte o Summary ou remova a experiência menos relevante, preservando os requisitos obrigatórios. Execute o helper uma vez para confirmar o resultado. Se voltar a falhar, encerre e informe a pendência. Para carta que exceder o limite após o ajuste de fonte, encurte o texto uma vez e execute o helper novamente.
6. Use a contagem do helper como única verificação do PDF. O agente não abre, rasteriza ou extrai texto do arquivo. Publique o PDF aprovado com o nome final e remova os intermediários desta execução, conforme o `AGENTS.md`. Preserve os outros materiais.
