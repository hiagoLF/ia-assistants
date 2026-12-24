---
name: comment-on-posts
description: Escreva e publique comentários construtivos em posts de outras pessoas no LinkedIn e reaja a cada post. Use quando o usuário enviar neste chat os links dos posts que quer comentar.
---

# Comentar em posts do LinkedIn

## Preparar a aba e distribuir os links

1. Use o navegador externo e identifique a aba já aberta para o trabalho. Reutilize essa mesma aba para todos os links. Se não conseguir identificar a aba correta, peça ao usuário que indique qual usar.
2. Antes de navegar pelos links, verifique se a área de exibição da página mede exatamente **375 × 667 pixels CSS**. Quando a ferramenta permitir, leia `window.innerWidth` e `window.innerHeight`. Se o tamanho estiver diferente ou não puder ser verificado, pare, peça ao usuário que configure a aba para 375 × 667 e aguarde a confirmação. Confira novamente o tamanho se a ferramenta permitir. Se o tamanho continuar incorreto, mantenha a pausa.
3. Processe os links na ordem enviada. Delegue cada link a um subagente separado, com o identificador da mesma aba, estas instruções e o escopo autorizado. Aguarde o resultado final do subagente antes de iniciar o próximo. Cada subagente deve conferir a condição de exibição antes de trabalhar em seu link e devolver ao agente principal qualquer bloqueio que exija ação do usuário. Se a aba sair do tamanho exigido, pause toda a fila até o usuário confirmar o ajuste.

## Escrever o comentário

1. Abra o link na aba indicada, confirme o post e o autor e leia o conteúdo completo, incluindo a mídia quando for necessária para entender a ideia. Baseie o comentário em um ponto específico do post.
2. Escolha exatamente um destes tons para o comentário:

   - Concordar e reforçar um ponto do post.
   - Concordar e sugerir uma melhoria ou correção em um ponto do post.
   - Concordar e acrescentar algo que complemente a ideia.
   - Discordar respeitosamente e sugerir uma correção ou alternativa.

3. Faça uma contribuição concreta, como uma explicação, um exemplo ou uma sugestão aplicável. Evite elogios genéricos e preserve a voz do usuário sem inventar experiências pessoais. Use o idioma solicitado pelo usuário ou, na falta de indicação, o idioma do post.
4. No editor do LinkedIn, digite `@` seguido do nome do autor e selecione o perfil ou a página correta nas sugestões. Se o perfil ou a página correta não aparecer, apague o texto usado na busca de menção e prossiga com a publicação sem marcar o autor. Confira se o comentário tem no máximo **70 palavras**, incluindo o nome quando houver menção.

## Publicar, reagir e verificar

1. O usuário já autorizou publicar o comentário e reagir a cada post cujo link enviar neste chat para este fluxo. Prossiga diretamente. Se o usuário pedir apenas sugestões, entregue o texto no chat e indique a reação pretendida.
2. Com ou sem menção, confirme que o comentário publicado apareceu no post. Em seguida, abra o seletor de reações do próprio post e escolha a reação disponível que melhor combine com o tom do comentário. Verifique se a reação ficou selecionada.
3. Se o resultado de uma ação estiver incerto, confira o estado do post antes de repetir para evitar um comentário duplicado ou remover uma reação já aplicada. Informe ao agente principal o comentário, a reação e qualquer etapa pendente. Ao final, apresente ao usuário o resultado por link.
