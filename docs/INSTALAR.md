# 📲 Instalar o Nyx na sua TV Samsung, LG ou no Fire TV Stick

<sub>[English](INSTALL.md) · Português</sub>

Tem uma TV LG? Vá para a [seção TV LG](#-tv-lg-webos). Tem um Fire TV Stick? Vá para a [seção Fire TV Stick](#-fire-tv-stick). O começo desta página é para TV Samsung.

O Nyx não está na loja da Samsung. Você instala **uma vez** com o **[Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung)**,
um app gratuito da comunidade que manda o Nyx para a TV pelo Wi‑Fi. Ele roda no celular (Android) ou no computador
(Windows, macOS, Linux). Não precisa de Tizen Studio. Depois disso, o Nyx abre na TV como qualquer outro app, sem o celular.

**Você precisa de:**

- TV Samsung de **2021 em diante** (Tizen 6.0 ou mais novo).
- Celular ou computador no **mesmo Wi‑Fi** da TV (não use rede de convidados).
- Em TVs de 2023 em diante (Tizen 7+), uma **conta Samsung** gratuita.

## 1. Baixe o Apps2Samsung

- **Android:** baixe o arquivo que termina em `-android.apk` no [último release](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest) e instale.
  Se usa Obtainium ou F‑Droid, dá para adicionar por lá e ele se atualiza sozinho (veja o [README deles](https://github.com/Apps2Samsung/Apps2Samsung#-get-the-android-app-auto-updating)).
- **Computador:** baixe a versão do seu sistema na [mesma página](https://github.com/Apps2Samsung/Apps2Samsung/releases/latest).

Abra o app e anote o **IP** do celular ou computador. Ele aparece nas configurações como *Local IP* e tem a cara de `192.168.0.20`.

## 2. Ligue o Modo Desenvolvedor na TV

1. Aperte **Home** no controle e abra **Apps**.
2. Digite `1` `2` `3` `4` `5` no controle. Se o controle não tem números, aperte **123** e digite na tela.
3. Ligue o **Modo desenvolvedor** e coloque em **IP do PC host** o IP do passo 1.
4. Reinicie a TV.

O Modo Desenvolvedor só aceita instalação vinda desse IP.

## 3. Instale o Nyx

1. No Apps2Samsung, escolha a sua TV. Ele procura sozinho no Wi‑Fi. Se não achar, digite o IP da TV.
2. Procure **Nyx** no catálogo, em **IPTV & Live TV**, e toque em **Instalar**.
   Se o Nyx ainda não aparecer no catálogo, baixe o [`nyx.wgt`](https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.wgt)
   e escolha como **`.wgt` próprio**.
3. Se ele pedir, entre na sua conta Samsung. É só na primeira vez: a Samsung emite o certificado que faz a TV aceitar o app.

Pronto: o Nyx abre na TV. Adicione a sua lista (Xtream Codes ou M3U) e já pode assistir.

## Atualizar

O Nyx se atualiza sozinho pela internet: baixa a versão nova em segundo plano e usa na próxima vez que abrir.
Em *Configurações › Sobre* aparecem a versão, o estado da atualização e o botão **Procurar agora**.
Se uma versão nova não abrir direito, o Nyx volta sozinho para a anterior.

Use o instalador só em dois casos: se o seu Nyx é a versão 1.3 ou anterior (ainda não tinha atualização sozinho),
ou se *Configurações › Sobre* disser que a versão nova precisa ser instalada pelo celular ou PC (acontece quando muda algo do pacote, como permissões).

O Apps2Samsung mostra os apps instalados na TV e avisa quando sai versão nova do Nyx. Atualize por ele mesmo.
Se você instalou pelo `.wgt` próprio, baixe o `nyx.wgt` de novo pelo mesmo link e instale do mesmo jeito.

Suas listas, favoritos e progresso continuam lá, **desde que você atualize pelo mesmo instalador da primeira vez**.
Cada instalador assina o Nyx com uma chave diferente, e a TV recusa a troca.

## Se der problema

| Problema | O que fazer |
|---|---|
| O Apps2Samsung não acha a TV | Confira se estão no mesmo Wi‑Fi, se o Modo Desenvolvedor está ligado com o IP certo e se a TV foi reiniciada. Se ainda não achar, tire a TV da tomada por 15 segundos e ligue de novo. |
| O IP aparece invertido na TV (`20.0.168.192`) | A TV está num idioma escrito da direita para a esquerda. Digite o IP de trás para frente. |
| *Author certificate not match* | O Nyx já foi instalado por outro instalador ou outro computador. Desinstale na TV (segure **OK** no ícone do Nyx → **Excluir**) e instale de novo. Isso apaga as listas salvas. |

## Outra opção: TV Installer (Android)

O [TV Installer](https://github.com/sunic007/tvinstaller) faz a mesma coisa, só no Android 7+. Ligue o Modo Desenvolvedor com o IP do celular,
adicione um `.wgt` próprio por link e cole:

```
https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.wgt
```

## 📺 TV LG (webOS)

Funciona em TVs LG com **webOS 5 (2020) ou mais novo**. Testado numa LG com webOS 25. A LG não tem loja para apps de fora, então o Nyx entra pelo **Modo Desenvolvedor** da própria TV, a partir de um computador no mesmo Wi‑Fi. Leva uns 15 minutos, uma vez só.

**Você precisa de:**

- TV LG com webOS 5 ou mais novo.
- Um computador (Windows, macOS ou Linux) com o [Node.js](https://nodejs.org) instalado, no **mesmo Wi‑Fi** da TV (rede principal, não a de visitantes).
- Uma conta de desenvolvedor da LG, gratuita (só e-mail e senha).

### 1. Ligue o Modo Desenvolvedor na TV

1. Crie a conta grátis em [webostv.developer.lge.com](https://webostv.developer.lge.com) e confirme o e-mail.
2. Na TV, abra a **LG Content Store**, procure **Developer Mode** e instale.
3. Abra o app, entre com a conta e ligue **Dev Mode Status** e **Key Server**. A TV reinicia.
4. Abra o Developer Mode de novo e anote o **IP** da TV (*IP Address*) e a **Passphrase**.

### 2. Cadastre a TV no computador

Num terminal, troque `IP_DA_TV` pelo IP que você anotou:

```
npx --yes --package=@webos-tools/cli -- ares-setup-device --add lg --info "{'host':'IP_DA_TV','port':'9922','username':'prisoner'}"
npx --package=@webos-tools/cli -- ares-novacom --device lg --getkey
```

O segundo comando pede a **passphrase**. Depois, grave a passphrase no cadastro (troque `SENHA`) e confira:

```
npx --package=@webos-tools/cli -- ares-setup-device --modify lg --info "{'host':'IP_DA_TV','port':'9922','username':'prisoner','privateKey':'lg_webos','passphrase':'SENHA'}"
npx --package=@webos-tools/cli -- ares-device -i --device lg
```

Se o último comando mostrar o modelo da TV, ela está conectada.

### 3. Instale o Nyx na LG

Baixe o [`nyx.ipk`](https://github.com/victorreinor/nyx-tv/releases/latest/download/nyx.ipk) e, na pasta onde ele ficou:

```
npx --package=@webos-tools/cli -- ares-install --device lg nyx.ipk
npx --package=@webos-tools/cli -- ares-launch --device lg app.nyx.tv
```

Pronto: o Nyx abre na TV e fica na lista de apps. Adicione a sua lista (Xtream Codes ou M3U) e já pode assistir.
Se preferir janelas a comandos, o [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop), um projeto da comunidade, instala o mesmo `.ipk` pelo Modo Desenvolvedor.

### Manter funcionando

O Nyx se atualiza sozinho pela internet, como na Samsung: baixa a versão nova em segundo plano e usa na próxima vez que abrir.
Só reinstale (passo 3 de novo) se *Configurações › Sobre* pedir. Listas, favoritos e progresso continuam lá.

O Modo Desenvolvedor **expira**. Abra o app **Developer Mode** de vez em quando e toque em **Extend Session Time**. Se passar do prazo, o Nyx some da TV: ligue o modo de novo e repita o passo 3.

### Problemas com a LG

| Problema | O que fazer |
|---|---|
| O computador não alcança a TV (`No route to host`, `Failed to get ssh private key`) | Confira o IP e se o **Key Server** está ligado. Computador e TV precisam estar na **mesma rede Wi‑Fi** (se o roteador tem uma rede 5G separada, use o mesmo nome nos dois) e a opção *Isolamento de AP / Client Isolation* do roteador precisa estar desligada. |
| No macOS o terminal não alcança nada da rede local | *Ajustes do Sistema* → *Privacidade e Segurança* → *Rede Local* e ligue o app do terminal. Feche e abra o terminal de novo. |
| *All configured authentication methods failed* | Falta gravar a passphrase: rode o comando com `--modify` do passo 2. |
| O Nyx sumiu da TV | O Modo Desenvolvedor expirou. Ligue de novo no app Developer Mode e repita o passo 3. |

### Bom saber (LG)

- No **Magic Remote**, as setas, o OK, o ponteiro e a roda funcionam. Se o ponteiro atrapalhar, aperte uma seta para ele sumir.
- As **teclas coloridas** abrem as mesmas ações da Samsung. Controles sem cores têm o botão **123**, que mostra as cores na tela.
- Ainda não existem na LG a escolha de áudio e legenda do vídeo e as fileiras no ícone do Nyx.

## 🔥 Fire TV Stick

Funciona no Fire OS (baseado em Android). Testado num Fire TV Stick Lite com Fire OS 7. Sticks com o Vega OS da Amazon não rodam APK.

### Instalar

1. Na tela inicial, procure e instale o app **Downloader** (ícone laranja).
2. Abra *Configurações* → *Minha Fire TV* → *Opções do desenvolvedor* → *Instalar apps desconhecidos* e ligue o **Downloader**.
   Se *Opções do desenvolvedor* não aparecer: em *Minha Fire TV* → *Sobre*, clique 7 vezes no nome do aparelho.
3. Abra o Downloader, digite o endereço abaixo, baixe e toque em **Instalar**:

   ```
   https://github.com/victorreinor/nyx-tv/releases/download/fire-v1.13.0/nyx.apk
   ```
4. Abra o Nyx e adicione a sua lista (Xtream Codes ou M3U).

### Atualizar no Fire TV

A partir da 1.13.0 o Nyx se atualiza sozinho pela internet, como na TV Samsung. Só quando *Configurações › Sobre* pedir um APK novo
(mudança na parte Android) ou se você tem a 1.12.0: baixe o APK em [releases](https://github.com/victorreinor/nyx-tv/releases)
(as que começam com `fire-`) pelo Downloader e instale por cima. Listas, favoritos e histórico continuam.

### Bom saber

- O ícone aparece quadrado, com faixas cinza: é como o Fire TV mostra apps instalados por fora da loja.
- O Fire TV não deixa apps de fora da loja criarem fileiras de "continuar assistindo" na tela inicial. O Nyx mostra isso no próprio Início.
- O botão **☰** do controle faz o papel das teclas coloridas.

---

<sub>Apps2Samsung, TV Installer e webOS Dev Manager são projetos independentes da comunidade, não são do Nyx, da Samsung nem da LG.
O Nyx é um player: ele não fornece, hospeda nem vende conteúdo.</sub>
