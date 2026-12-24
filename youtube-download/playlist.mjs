import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { lstat, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { argv, env, stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { baixarNaAba, comAbaConversor, formatoAudio, lerId, pastaDownloads } from './baixar.mjs';

const executar = promisify(execFile);
const nomeFila = 'pendentes.txt';
const nomeTitulos = '.titulos.json';
const ytDlpLocal = fileURLToPath(new URL('./.tools/yt-dlp', import.meta.url));
const comandoYtDlp = existsSync(ytDlpLocal) ? ytDlpLocal : 'yt-dlp';

async function solicitarPlaylist() {
  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const entrada = (await terminal.question('URL da playlist do YouTube: ')).trim();
    const url = URL.canParse(entrada) ? new URL(entrada) : null;
    const id = url?.searchParams.get('list');
    if (!url || !['http:', 'https:'].includes(url.protocol)
        || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(url.hostname)
        || !/^[\w-]{2,150}$/.test(id ?? '')) {
      throw new Error('Informe uma URL do YouTube com o parâmetro list da playlist.');
    }
    return { id, url: `https://www.youtube.com/playlist?list=${id}` };
  } finally {
    terminal.close();
  }
}

async function listarVideos(url) {
  let resultado;
  try {
    resultado = await executar(comandoYtDlp, ['--ignore-config', '--flat-playlist', '--dump-single-json',
      '--yes-playlist', '--', url], { maxBuffer: 32 * 1024 * 1024, timeout: 120_000 });
  } catch (erro) {
    if (erro.code === 'ENOENT') throw new Error('Instale o yt-dlp local com npm run playlist:setup.');
    throw new Error('Não foi possível consultar a playlist com o yt-dlp. '
      + (erro.stderr?.trim() || erro.message));
  }

  const { title, entries } = JSON.parse(resultado.stdout) ?? {};
  if (!Array.isArray(entries)) throw new Error('O YouTube não retornou uma playlist.');
  const validos = entries.filter(entrada => typeof entrada?.id === 'string'
    && /^[A-Za-z0-9_-]{11}$/.test(entrada.id));
  if (validos.length !== entries.length) {
    console.warn(`${entries.length - validos.length} item(ns) sem link disponível no YouTube.`);
  }
  const videos = [...new Map(validos.map(({ id, title }) => [id, {
    id, titulo: title, link: `https://www.youtube.com/watch?v=${id}`,
  }])).values()];
  return { titulo: title || 'Playlist', videos };
}

function lerVisualizacoes(valor) {
  if (typeof valor !== 'string' || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return Number.isSafeInteger(numero) ? numero : undefined;
}

async function consultarVisualizacoesPelaApi(videos, chave) {
  for (let inicio = 0; inicio < videos.length; inicio += 50) {
    const lote = videos.slice(inicio, inicio + 50);
    const url = new URL('https://youtube.googleapis.com/youtube/v3/videos');
    url.searchParams.set('part', 'statistics');
    url.searchParams.set('id', lote.map(video => video.id).join(','));
    url.searchParams.set('key', chave);
    const resposta = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const { items } = await resposta.json();
    const visualizacoes = new Map(items.map(item => [item.id, lerVisualizacoes(item.statistics?.viewCount)]));
    for (const video of lote) video.visualizacoes = visualizacoes.get(video.id);
  }
}

async function ordenarPorVisualizacoes(videos) {
  console.log(`Consultando visualizações de ${videos.length} vídeo(s)…`);
  const chave = env.YOUTUBE_API_KEY?.trim();
  if (chave) {
    try {
      await consultarVisualizacoesPelaApi(videos, chave);
    } catch {
      console.warn('A API do YouTube ficou indisponível. Consultando os vídeos restantes com o yt-dlp.');
    }
  }

  // A listagem rápida pode trazer contagens arredondadas, que não servem para desempatar.
  const faltantes = videos.filter(video => video.visualizacoes === undefined).values();
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (const video of faltantes) {
      try {
        const resultado = await executar(comandoYtDlp, ['--ignore-config', '--no-playlist', '--skip-download',
          '--ignore-no-formats-error', '--socket-timeout', '10', '--extractor-retries', '1',
          '--print', '%(view_count)s', '--', video.link], { timeout: 35_000 });
        video.visualizacoes = lerVisualizacoes(resultado.stdout.trim());
      } catch {
        // Um vídeo indisponível fica na fila sem que sua posição seja inventada.
      }
    }
  }));

  const classificados = videos.filter(video => video.visualizacoes !== undefined)
    .sort((a, b) => b.visualizacoes - a.visualizacoes);
  const semContagem = videos.filter(video => video.visualizacoes === undefined);
  if (semContagem.length) console.warn(`${semContagem.length} vídeo(s) sem contagem disponível ficarão no fim da fila, sem posição.`);
  const digitos = String(classificados.length).length;
  return {
    links: [
      ...classificados.map((video, indice) => `${String(indice + 1).padStart(digitos, '0')}. ${video.link}`),
      ...semContagem.map(video => `?. ${video.link}`),
    ],
    titulos: Object.fromEntries(videos.map(video => [video.id, video.titulo])),
  };
}

function lerEntrada(linha) {
  const item = /^(\d+|\?)\.\s+(.+)$/.exec(linha);
  const link = item?.[2] ?? linha;
  return { posicao: item?.[1], link, id: lerId(link) };
}

async function substituirArquivo(caminho, conteudo) {
  const temporario = `${caminho}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporario, conteudo, { flag: 'wx' });
    await rename(temporario, caminho);
  } finally {
    await rm(temporario, { force: true });
  }
}

async function atualizarFila(fila, links) {
  const caminho = join(fila.pasta, nomeFila);
  if (links.length === 0) {
    await rm(caminho, { force: true });
    await rm(join(fila.pasta, nomeTitulos), { force: true });
  } else {
    await substituirArquivo(caminho, links.join('\n') + '\n');
  }
  fila.links = links;
}

async function lerFila(pasta) {
  try {
    const texto = await readFile(join(pasta, nomeFila), 'utf8');
    const titulos = await readFile(join(pasta, nomeTitulos), 'utf8').then(JSON.parse).catch(erro => {
      if (erro.code !== 'ENOENT') throw erro;
      return {};
    });
    return { pasta, titulos, links: texto.split(/\r?\n/).map(link => link.trim()).filter(Boolean) };
  } catch (erro) {
    if (erro.code !== 'ENOENT') throw erro;
  }
}

async function pastasDePlaylist() {
  return (await readdir(pastaDownloads, { withFileTypes: true }))
    .filter(entrada => entrada.isDirectory())
    .map(entrada => join(pastaDownloads, entrada.name))
    .sort();
}

function nomeComSufixo(titulo, sufixo, padrao, prefixo = '') {
  const nomeSeguro = titulo.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim().replace(/^\.+|[. ]+$/g, '');
  const limite = 255 - Buffer.byteLength(prefixo + sufixo);
  let nome = '';
  for (const caractere of nomeSeguro) {
    if (Buffer.byteLength(nome + caractere) > limite) break;
    nome += caractere;
  }
  return prefixo + (nome || padrao) + sufixo;
}

async function criarFila() {
  const { id, url } = await solicitarPlaylist();
  const sufixo = ` [${id}]`;
  const existente = (await pastasDePlaylist()).find(pasta => basename(pasta).endsWith(sufixo));
  if (existente) {
    const fila = await lerFila(existente);
    if (fila) return fila;
  }

  console.log('Buscando os vídeos da playlist…');
  const { titulo, videos } = await listarVideos(url);
  if (videos.length === 0) {
    throw new Error('A playlist não retornou links de vídeos. Verifique se ela é pública ou não listada '
      + 'e se está usando o yt-dlp local de npm run playlist:setup.');
  }
  const { links, titulos } = await ordenarPorVisualizacoes(videos);
  const pasta = existente ?? join(pastaDownloads, nomeComSufixo(titulo, sufixo, 'Playlist'));
  await mkdir(pasta, { recursive: true });
  const fila = { pasta, titulos, links: [] };
  await substituirArquivo(join(pasta, nomeTitulos), JSON.stringify(titulos));
  await atualizarFila(fila, links);
  return fila;
}

async function tituloDoVideo(fila, id) {
  const titulo = fila.titulos[id];
  if (typeof titulo === 'string' && titulo.trim()) return titulo;

  // Filas criadas antes de salvar os títulos ainda contêm links suficientes para consultá-los.
  const url = new URL('https://www.youtube.com/oembed');
  url.searchParams.set('url', `https://www.youtube.com/watch?v=${id}`);
  try {
    const resposta = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (resposta.ok) {
      const { title } = await resposta.json();
      if (typeof title === 'string' && title.trim()) return title;
    }
  } catch {
    // A consulta do título não impede o download de um vídeo acessível no conversor.
  }
  return 'Vídeo';
}

async function reconciliarFila(fila) {
  const baixados = new Set();
  for (const entrada of await readdir(fila.pasta, { withFileTypes: true })) {
    if (!entrada.isFile()) continue;
    const nome = entrada.name;
    const id = / \[([A-Za-z0-9_-]{11})\]\.mp3$/i.exec(nome)?.[1]
      ?? /^([A-Za-z0-9_-]{11})-128kbps\.mp3$/i.exec(nome)?.[1];
    if (id && (await lstat(join(fila.pasta, nome))).size > 0) baixados.add(id);
  }
  const restantes = fila.links.filter(linha => !baixados.has(lerEntrada(linha).id));
  if (restantes.length !== fila.links.length || restantes.length === 0) {
    await atualizarFila(fila, restantes);
  }
  if (restantes.length === 0) console.log(`Playlist concluída: ${basename(fila.pasta)}`);
}

async function baixarFilas(page, substituirAba, filas, terminal) {
  for (const fila of filas) {
    if (fila.links.length === 0) continue;
    console.log(`Playlist: ${basename(fila.pasta)} (${fila.links.length} pendente(s))`);
    for (const linha of new Set(fila.links)) {
      const { id, link, posicao } = lerEntrada(linha);
      if (!id) {
        console.error(`Link inválido mantido na fila: ${linha}`);
        continue;
      }

      const titulo = await tituloDoVideo(fila, id);
      const prefixo = posicao === '?' ? 'Sem ranking.' : posicao ? `${posicao}.` : '';
      const destino = join(fila.pasta, nomeComSufixo(titulo, ` [${id}].mp3`, 'Vídeo', prefixo));
      const controle = new AbortController();
      let troca;
      const pular = linha => {
        if (linha.trim() || troca) return;
        controle.abort();
        troca = substituirAba();
        void troca.catch(() => {});
      };
      terminal.on('line', pular);
      console.log(`Baixando ${titulo} (${link})`);
      console.log('Caso a página tenha apontado erro, pressione Enter para pular este vídeo.');
      try {
        // A faixa só é publicada após a conversão para MP3.
        await baixarNaAba(page, { id, ...formatoAudio }, destino, controle.signal);
      } catch (erro) {
        if (controle.signal.aborted) {
          console.log(`Vídeo pulado: ${titulo}`);
        } else {
          console.error(`Download pendente para ${link}. ${erro.message}`);
          if (page.isClosed()) throw erro;
          continue;
        }
      } finally {
        terminal.off('line', pular);
        if (troca) page = await troca;
      }
      await atualizarFila(fila, fila.links.filter(pendente => pendente !== linha));
    }
    console.log(fila.links.length === 0
      ? `Playlist concluída: ${basename(fila.pasta)}`
      : `Ainda faltam ${fila.links.length} link(s) em ${basename(fila.pasta)}.`);
  }
}

try {
  const filas = argv.includes('--continuar')
    ? (await Promise.all((await pastasDePlaylist()).map(lerFila))).filter(Boolean)
    : [await criarFila()];
  if (filas.length === 0) console.log('Nenhuma playlist pendente.');
  for (const fila of filas) await reconciliarFila(fila);
  if (filas.some(fila => fila.links.some(linha => lerEntrada(linha).id))) {
    const terminal = createInterface({ input: stdin, output: stdout });
    terminal.on('SIGINT', () => process.kill(process.pid, 'SIGINT'));
    try {
      await comAbaConversor(!argv.includes('--perfil-separado'), (page, substituirAba) =>
        baixarFilas(page, substituirAba, filas, terminal));
    } finally {
      terminal.close();
    }
  }
  if (filas.some(fila => fila.links.length > 0)) {
    console.log('Use npm run continuar para tentar novamente os links pendentes.');
    process.exitCode = 1;
  }
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
