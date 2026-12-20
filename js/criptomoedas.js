const API_KEY = "CG-ccrnfaDDrR1Juyfd6naFXBR3";
const API_BASE = "https://api.coingecko.com/api/v3";

const coinIds = ["bitcoin", "ethereum", "litecoin", "ripple", "binancecoin"];
const coinNames = {
  bitcoin: "Bitcoin",
  ethereum: "Ethereum",
  litecoin: "Litecoin",
  ripple: "XRP",
  binancecoin: "BNB"
};

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 2
});

let priceChart = null;

function apiHeaders() {

  return API_KEY && !API_KEY.startsWith("COLOQUE_")
    ? { "x-cg-demo-api-key": API_KEY }
    : {};
}

async function apiGet(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    headers: apiHeaders()
  });

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error("Chave da API ausente ou inválida. Confira a configuração em js/criptomoedas.js.");
    }
    if (response.status === 429) {
      throw new Error("Limite de consultas atingido. Aguarde um pouco e tente novamente.");
    }
    throw new Error(`A API respondeu com o erro ${response.status}.`);
  }

  return response.json();
}

function setApiStatus(message, isError = false) {
  const status = document.getElementById("apiStatus");
  const dot = document.getElementById("apiStatusDot");
  if (status) status.textContent = message;
  if (dot) {
    dot.style.background = isError ? "#ff7777" : "#58e0d0";
    dot.style.boxShadow = isError ? "0 0 14px #ff7777" : "0 0 14px #58e0d0";
  }
}

async function atualizarCotacoes() {
  setApiStatus("Atualizando cotações...");

  try {
    const ids = coinIds.join(",");
    const dados = await apiGet(
      `/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=brl&include_last_updated_at=true`
    );

    coinIds.forEach((id) => {
      const elemento = document.getElementById(id);
      const valor = dados[id]?.brl;

      if (elemento) {
        elemento.textContent = Number.isFinite(valor) ? brl.format(valor) : "Indisponível";
      }
    });

    const timestamps = coinIds
      .map((id) => dados[id]?.last_updated_at)
      .filter(Boolean);
    const timestampMaisRecente = timestamps.length ? Math.min(...timestamps) : null;

    const atualizacao = document.getElementById("ultima-atualizacao");
    if (atualizacao) {
      atualizacao.textContent = timestampMaisRecente
        ? `Dados atualizados em ${new Date(timestampMaisRecente * 1000).toLocaleString("pt-BR")}.`
        : "Cotação recebida. Horário de atualização não informado pela API.";
    }

    setApiStatus("Cotações carregadas");
  } catch (erro) {
    console.error("Erro ao consultar CoinGecko:", erro);
    setApiStatus(erro.message, true);

    coinIds.forEach((id) => {
      const elemento = document.getElementById(id);
      if (elemento && elemento.textContent.includes("Carregando")) {
        elemento.textContent = "Indisponível";
      }
    });

    const atualizacao = document.getElementById("ultima-atualizacao");
    if (atualizacao) atualizacao.textContent = "Não foi possível atualizar. Verifique a chave e sua conexão.";
  }
}

async function carregarHistorico(coinId) {
  const status = document.getElementById("chartStatus");
  if (status) status.textContent = "Carregando histórico...";

  try {
    const historico = await apiGet(
      `/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=brl&days=7`
    );

    const precos = historico.prices || [];
    if (!precos.length) throw new Error("A API não retornou dados históricos para este ativo.");

    const labels = precos.map((item) =>
      new Date(item[0]).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })
    );
    const valores = precos.map((item) => item[1]);

    const canvas = document.getElementById("priceChart");
    if (!canvas || typeof Chart === "undefined") {
      throw new Error("Não foi possível carregar a biblioteca do gráfico.");
    }

    if (priceChart) priceChart.destroy();

    const contexto = canvas.getContext("2d");
    const gradiente = contexto.createLinearGradient(0, 0, 0, 300);
    gradiente.addColorStop(0, "rgba(85, 167, 255, 0.30)");
    gradiente.addColorStop(1, "rgba(85, 167, 255, 0.01)");

    priceChart = new Chart(contexto, {
      type: "line",
      data: {
        labels,
        datasets: [{
          label: `${coinNames[coinId]} (BRL)`,
          data: valores,
          borderColor: "#58e0d0",
          backgroundColor: gradiente,
          fill: true,
          borderWidth: 2,
          pointRadius: 0,
          pointHitRadius: 12,
          tension: 0.28
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: "index" },
        plugins: {
          legend: { labels: { color: "#c8d5e8", usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: (context) => ` ${brl.format(context.parsed.y)}`
            }
          }
        },
        scales: {
          x: {
            ticks: { color: "#9aabc4", maxTicksLimit: 7 },
            grid: { color: "rgba(174,197,230,.08)" }
          },
          y: {
            ticks: {
              color: "#9aabc4",
              callback: (value) => brl.format(value)
            },
            grid: { color: "rgba(174,197,230,.08)" }
          }
        }
      }
    });

    if (status) status.textContent = `Histórico de ${coinNames[coinId]} nos últimos 7 dias.`;
  } catch (erro) {
    console.error("Erro ao carregar histórico:", erro);
    if (status) status.textContent = `Não foi possível carregar o gráfico: ${erro.message}`;
  }
}

function configurarInterface() {
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");

  menuToggle?.addEventListener("click", () => {
    const aberto = navLinks.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(aberto));
  });

  navLinks?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      navLinks.classList.remove("open");
      menuToggle?.setAttribute("aria-expanded", "false");
    });
  });

  document.getElementById("refreshPrices")?.addEventListener("click", atualizarCotacoes);

  document.getElementById("coinSelector")?.addEventListener("change", (event) => {
    carregarHistorico(event.target.value);
  });

  const form = document.getElementById("contactForm");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const status = document.getElementById("formStatus");

    if (!form.reportValidity()) return;

    status.textContent = "Formulário validado!";
    form.reset();
  });

  document.getElementById("currentYear").textContent = new Date().getFullYear();

  const backToTop = document.getElementById("backToTop");
  window.addEventListener("scroll", () => {
    backToTop?.classList.toggle("visible", window.scrollY > 500);
  }, { passive: true });
  backToTop?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
}

document.addEventListener("DOMContentLoaded", () => {
  configurarInterface();
  atualizarCotacoes();
  carregarHistorico("bitcoin");
  window.setInterval(atualizarCotacoes, 5 * 60 * 1000);
});
