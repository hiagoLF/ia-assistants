import { execFile } from 'node:child_process';
import { copyFile, link, mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { argv, stdin, stdout } from 'node:process';
import { setTimeout as aguardar } from 'node:timers/promises';
import { promisify } from 'node:util';

const executar = promisify(execFile);
export const pastaDownloads = fileURLToPath(new URL('./downloads/', import.meta.url));
export const formatoAudio = { aba: 'Audio', qualidade: '128kbps', extensao: 'mp3' };
const perfilChrome = fileURLToPath(new URL('./.chrome-profile/', import.meta.url));
const formatos = {
  '1': formatoAudio,
  '2': { aba: 'Video', qualidade: '720p', extensao: 'mp4' },
};

export function lerId(endereco) {
  const url = URL.canParse(endereco) ? new URL(endereco) : null;
  if (!url || !['http:', 'https:'].includes(url.protocol)) return null;

  const segmentos = url.pathname.split('/').filter(Boolean);
  let id;
  if (url.hostname === 'youtu.be') {
    id = segmentos[0];
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    if (['shorts', 'live', 'embed'].includes(segmentos[0])) id = segmentos[1];
  }

  return /^[A-Za-z0-9_-]{11}$/.test(id ?? '') ? id : null;
}

async function solicitarOpcoes() {
  const terminal = createInterface({ input: stdin, output: stdout });
  let encerrado = false;
  terminal.once('close', () => { encerrado = true; });

  async function perguntar(mensagem) {
    if (encerrado) throw new Error('Entrada encerrada antes da escolha.');
    return (await terminal.question(mensagem)).trim();
  }

  try {
    let id;
    while (!id) {
      id = lerId(await perguntar('URL do vídeo do YouTube: '));
      if (!id) console.log('Informe uma URL válida de um vídeo do YouTube.');
    }

    while (true) {
      const escolha = await perguntar('Baixar [1] Música (MP3) ou [2] Vídeo (MP4)? ');
      if (Object.hasOwn(formatos, escolha)) return { id, ...formatos[escolha] };
      console.log('Digite 1 ou 2.');
    }
  } finally {
    terminal.close();
  }
}

const enderecoGoogle = /^https?:\/\/(?:www\.)?google\.com(?=[:/?#]|$)/i;

async function fecharAbaDoSite(popup) {
  const controle = new AbortController();
  const cancelarEspera = () => controle.abort();
  popup.once('close', cancelarEspera);
  try {
    await aguardar(4_000, undefined, { signal: controle.signal });
    await popup.close();
  } catch (erro) {
    if (!popup.isClosed()) console.warn('Não foi possível fechar a aba aberta pelo site: ' + erro.message);
  } finally {
    popup.off('close', cancelarEspera);
  }
}

async function preservarAbaDoConversor(page, fechamentos) {
  await page.route(enderecoGoogle, async route => {
    const pedido = route.request();
    if (pedido.isNavigationRequest() && pedido.frame() === page.mainFrame()) {
      console.log('Navegação para o Google impedida na aba do conversor.');
      // Uma resposta 204 mantém o documento atual aberto no Chromium.
      await route.fulfill({ status: 204 });
    } else {
      await route.fallback();
    }
  });

  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && enderecoGoogle.test(frame.url())) {
      console.warn('A aba do conversor foi redirecionada para o Google.');
    }
  });

  page.on('popup', popup => {
    console.log('O site abriu outra aba. Ela será fechada em 4 segundos.');
    const fechamento = fecharAbaDoSite(popup);
    fechamentos.add(fechamento);
    void fechamento.then(() => fechamentos.delete(fechamento));

    const voltarSeForGoogle = () => {
      if (!enderecoGoogle.test(popup.url())) return;

      popup.off('framenavigated', verificarNavegacao);
      void page.bringToFront().then(() => {
        console.log('O Google abriu em outra aba. Foco devolvido à aba do conversor.');
      }).catch(erro => {
        if (!page.isClosed()) console.warn('Não foi possível voltar à aba do conversor: ' + erro.message);
      });
    };

    const verificarNavegacao = frame => {
      if (frame === popup.mainFrame()) voltarSeForGoogle();
    };

    popup.on('framenavigated', verificarNavegacao);
    voltarSeForGoogle();
  });
}

async function desconectarChrome(chrome) {
  if (!chrome.isConnected()) return;
  try {
    // O Playwright direciona os downloads para sua pasta temporária durante a conexão.
    const sessao = await chrome.newBrowserCDPSession();
    await sessao.send('Browser.setDownloadBehavior', { behavior: 'default', eventsEnabled: false });
  } finally {
    await chrome.close();
  }
}

export async function comAbaConversor(usarChromePessoal, executar) {
  const { chromium } = await import('playwright');
  let chromePessoal;
  let contexto;
  let page;
  const fechamentos = new Set();

  try {
    if (usarChromePessoal) {
      console.log('Conectando ao Chrome aberto. Se o Chrome pedir autorização, permita a conexão.');
      chromePessoal = await chromium.connectOverCDP('chrome', {
        timeout: 60_000,
      }).catch(erro => {
        throw new Error('Abra o Chrome no perfil desejado e habilite a depuração em '
          + 'chrome://inspect/#remote-debugging. ' + erro.message);
      });
      contexto = chromePessoal.contexts()[0];
      page = await contexto.newPage();
    } else {
      contexto = await chromium.launchPersistentContext(perfilChrome, {
        channel: 'chrome',
        headless: false,
        acceptDownloads: true,
      });
      page = contexto.pages()[0] ?? await contexto.newPage();
    }
    await preservarAbaDoConversor(page, fechamentos);
    async function substituirAba() {
      const anterior = page;
      // Mantém uma aba aberta enquanto troca a página, inclusive no perfil separado.
      page = await contexto.newPage();
      await anterior.close();
      await preservarAbaDoConversor(page, fechamentos);
      return page;
    }
    return await executar(page, substituirAba);
  } finally {
    try {
      if (chromePessoal || fechamentos.size) await page?.close();
    } finally {
      await Promise.all(fechamentos);
      if (chromePessoal) {
        await desconectarChrome(chromePessoal);
      } else {
        await contexto?.close();
      }
    }
  }
}

export async function converterAudioParaMp3(origem, destino, sinal) {
  try {
    await executar('gst-launch-1.0', [
      '-q', 'uridecodebin', 'uri=' + pathToFileURL(origem).href, '!',
      'audioconvert', '!', 'audioresample', '!',
      'audio/x-raw,rate=44100,channels=2', '!',
      'lamemp3enc', 'target=bitrate', 'bitrate=320', 'cbr=true', '!',
      'audio/mpeg,rate=44100', '!', 'filesink', 'location=' + destino,
    ], { signal: sinal });
  } catch (erro) {
    sinal?.throwIfAborted();
    if (erro.code === 'ENOENT') {
      throw new Error('Instale o GStreamer com gst-launch-1.0, o decodificador AAC e o encoder lamemp3enc.');
    }
    throw new Error('Não foi possível converter para MP3. ' + (erro.stderr?.trim() || erro.message));
  }
  if ((await stat(destino)).size === 0) throw new Error('A conversão retornou um MP3 vazio.');
}

export async function baixarNaAba(page, { id, aba, qualidade, extensao }, destino, sinal) {
  const inicio = 'https://y2meta.is/en117/';
  const video = new URL('https://www.youtube.com/watch');
  video.searchParams.set('v', id);
  const enderecoDireto = new URL('https://embed.dlsrv.online/v1/full');
  enderecoDireto.searchParams.set('videoId', id);

  let conversor = page.frameLocator(`iframe[src="${enderecoDireto.href}"]`);
  try {
    await page.goto(inicio, { waitUntil: 'domcontentloaded', timeout: 15_000 });
    // O Gatsby exibe o campo antes de o React conectar o evento que envia o link.
    await page.waitForFunction(
      () => performance.getEntriesByName('onInitialClientRender', 'mark').length > 0,
      undefined,
      { timeout: 15_000 },
    );
    await page.getByPlaceholder('Search or paste youtube link here...', { exact: true })
      .fill(video.href, { timeout: 15_000 });

    // O formulário inicia a conversão ao reconhecer uma URL no campo.
    await conversor.getByRole('button', { name: aba, exact: true })
      .waitFor({ timeout: 15_000 });
  } catch (erro) {
    sinal?.throwIfAborted();
    if (erro.name !== 'TimeoutError') throw erro;
    console.log('A busca no Y2meta não foi concluída. Abrindo o conversor direto.');
    await page.goto(enderecoDireto.href, { waitUntil: 'domcontentloaded' });
    conversor = page;
  }
  await conversor.getByRole('button', { name: aba, exact: true }).click();
  const linha = conversor.getByRole('row').filter({
    has: conversor.getByRole('cell', { name: qualidade, exact: true }),
  });

  console.log('Preparando o arquivo. Se o site pedir uma verificação, conclua-a no navegador.');
  await linha.getByRole('button', { name: 'Download', exact: true }).click();

  const botaoFinal = conversor.getByRole('button', { name: 'Download Now', exact: true });
  await botaoFinal.waitFor({ timeout: 120_000 });
  sinal?.throwIfAborted();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 120_000 }),
    botaoFinal.click(),
  ]);

  const cancelar = () => { void download.cancel().catch(() => {}); };
  sinal?.addEventListener('abort', cancelar, { once: true });
  try {
    if (sinal?.aborted) cancelar();
    const temporario = await download.path();
    sinal?.throwIfAborted();
    if ((await stat(temporario)).size === 0) throw new Error('O conversor retornou um arquivo vazio.');
    await mkdir(dirname(destino), { recursive: true });
    // Publica o arquivo completo de uma vez para que a retomada não confunda uma cópia parcial com sucesso.
    const pastaTemporaria = await mkdtemp(join(dirname(destino), '.download-'));
    try {
      const completo = join(pastaTemporaria, 'arquivo');
      if (extensao === 'mp3') {
        console.log('Convertendo para MP3 estéreo, 44,1 kHz e 320 kbps…');
        await converterAudioParaMp3(temporario, completo, sinal);
      } else {
        await copyFile(temporario, completo);
      }
      sinal?.throwIfAborted();
      await link(completo, destino);
    } finally {
      await rm(pastaTemporaria, { recursive: true, force: true });
    }
  } finally {
    sinal?.removeEventListener('abort', cancelar);
    await download.delete();
  }
  console.log('Salvo em ' + destino);
}

if (argv[1] && import.meta.url === pathToFileURL(resolve(argv[1])).href) {
  try {
    const opcoes = await solicitarOpcoes();
    const { id, qualidade, extensao } = opcoes;
    const destino = join(pastaDownloads, id + '-' + qualidade + '.' + extensao);
    await comAbaConversor(argv.includes('--chrome-pessoal'), page => baixarNaAba(page, opcoes, destino));
  } catch (erro) {
    console.error(erro.code === 'EEXIST'
      ? 'Já existe um arquivo com esse nome na pasta downloads.'
      : 'Não foi possível baixar: ' + erro.message);
    process.exitCode = 1;
  }
}
