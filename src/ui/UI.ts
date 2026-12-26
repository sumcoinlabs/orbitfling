import { COURSES } from "../core/courses";
import { describeRocketUpgrade, evolutionFromRocketLevel } from "../core/evolution";
import { SHOP_ITEMS, type ShopItem } from "../core/shop";
import { upgradeCost } from "../core/upgrades";
import type { AgeGroup, CourseId, GamePhase, RunResult, SaveData } from "../core/types";

export interface UIHandlers {
  onAge: (age: AgeGroup) => void;
  onUpgrade: (kind: "slingshot" | "rocket" | "income") => void;
  onHyper: () => void;
  onBoost: () => void;
  onMute: () => void;
  onShopToggle: () => void;
  onShopBuy: (id: ShopItem["id"]) => void;
  onCourse: (id: CourseId) => void;
  onResultsClose: () => void;
  onDoubleCoins: () => void;
}

export class UI {
  readonly root: HTMLElement;
  private readonly els: Record<string, HTMLElement> = {};
  private courseSignature = "";

  constructor(root: HTMLElement, private readonly handlers: UIHandlers) {
    this.root = root;
    root.innerHTML = template();
    for (const node of root.querySelectorAll<HTMLElement>("[data-el]")) {
      this.els[node.dataset.el!] = node;
    }
    this.bind();
  }

  setAgeVisible(visible: boolean): void {
    this.els.age.classList.toggle("hidden", !visible);
  }

  setShopOpen(open: boolean): void {
    this.els.shop.classList.toggle("open", open);
  }

  setMuted(muted: boolean): void {
    this.els.mute.textContent = muted ? "Unmute" : "Mute";
  }

  updateHud(save: SaveData, phase: GamePhase, distance: number, speed: number, pull: number): void {
    const course = COURSES[save.currentCourse];
    const rocketLevel = save.rocketByCourse[save.currentCourse];
    const evo = evolutionFromRocketLevel(rocketLevel);
    this.els.coins.textContent = `${Math.floor(save.coins)}`;
    this.els.course.textContent = `${course.family}`;
    this.els.sky.textContent = course.skyName;
    this.els.best.textContent = `Best ${save.bestDistance.toFixed(0)} m`;
    this.els.distance.textContent = `${distance.toFixed(0)} m`;
    this.els.speed.textContent = `${Math.max(0, speed * 3.6).toFixed(0)}`;
    const needle = this.els.needle;
    const angle = -120 + Math.min(1, speed / 42) * 240;
    needle.style.transform = `rotate(${angle}deg)`;
    this.els.hint.textContent =
      phase === "flight"
        ? "Pitch and steer · dip nose to gain speed · pull up to climb"
        : phase === "aim"
          ? `Pull ${Math.round(pull * 100)}% · release to launch`
          : phase === "results"
          ? "Run complete · upgrade the rocket, then fly again"
          : "Drag back on the slingshot and release to launch";

    this.setUpgrade("slingshot", save.slingshot, upgradeCost("slingshot", save.slingshot), save.coins, "Launch power");
    this.setUpgrade(
      "rocket",
      rocketLevel,
      upgradeCost("rocket", rocketLevel),
      save.coins,
      describeRocketUpgrade(rocketLevel),
    );
    this.setUpgrade("income", save.income, upgradeCost("income", save.income), save.coins, "Coin multiplier");

    const hyper = this.els.hyper;
    if (save.hyperBooster <= 0) {
      hyper.querySelector("[data-el=hyperTitle]")!.textContent = "Hyper-Booster";
      hyper.querySelector("[data-el=hyperMeta]")!.textContent = "Watch Test Ad to unlock";
    } else {
      hyper.querySelector("[data-el=hyperTitle]")!.textContent = `Hyper-Booster Lv ${save.hyperBooster}`;
      hyper.querySelector("[data-el=hyperMeta]")!.textContent = "Watch Test Ad to upgrade";
    }

    this.els.boost.classList.toggle("hidden", phase !== "flight" || save.hyperBooster <= 0);
    this.els.upgrades.classList.toggle("hidden", phase === "flight" || phase === "age");
    const signature = `${save.currentCourse}|${save.unlockedCourses.join(",")}|${phase === "flight"}`;
    if (signature !== this.courseSignature) {
      this.courseSignature = signature;
      this.els.courses.innerHTML = "";
      for (const id of [1, 2, 3] as CourseId[]) {
        const unlocked = save.unlockedCourses.includes(id);
        const btn = document.createElement("button");
        btn.className = `chip${save.currentCourse === id ? " active" : ""}`;
        btn.disabled = !unlocked || phase === "flight";
        btn.textContent = unlocked ? `L${id}` : `L${id} locked`;
        btn.addEventListener("click", () => this.handlers.onCourse(id));
        this.els.courses.append(btn);
      }
    }

    this.els.parts.textContent = evo.fullyAssembled
      ? evo.tuneLevel > 0
        ? `Rocket ready · Tune ${evo.tuneLevel}`
        : "Rocket fully assembled"
      : `Parts ${evo.attachedCount}/4`;
  }

  showResults(result: RunResult, doubled: boolean): void {
    this.els.results.classList.remove("hidden");
    this.els.resultTitle.textContent = result.clearedGate
      ? "Orbital gate cleared!"
      : result.crashed
        ? "Bonk! Space junk"
        : "Touchdown";
    this.els.resultBody.textContent = `${result.distance.toFixed(1)} m · ${result.rings} rings · +${result.coins} coins`;
    const doubleBtn = this.els.double as HTMLButtonElement;
    doubleBtn.disabled = doubled;
    doubleBtn.textContent = doubled ? "2x Coins claimed" : "Test Rewarded Ad · 2x Coins";
  }

  hideResults(): void {
    this.els.results.classList.add("hidden");
  }

  showAd(label: string): void {
    this.els.ad.classList.remove("hidden");
    this.els.adLabel.textContent = label;
    this.els.adCount.textContent = "3";
  }

  setAdCount(value: string): void {
    this.els.adCount.textContent = value;
  }

  hideAd(): void {
    this.els.ad.classList.add("hidden");
  }

  refreshShop(save: SaveData): void {
    this.els.shopList.innerHTML = "";
    if (save.ageGroup === "under13") {
      const note = document.createElement("p");
      note.className = "shop-note";
      note.textContent = "Ask a grown-up before any simulated shop purchase.";
      this.els.shopList.append(note);
    }
    for (const item of SHOP_ITEMS) {
      const row = document.createElement("button");
      row.className = "shop-item";
      const owned =
        (item.id === "removeAds" && save.adsRemoved) || (item.id === "starter" && save.starterPackBought);
      row.disabled = owned;
      row.innerHTML = `<strong>${item.title}</strong><span>${owned ? "Owned" : item.priceLabel}</span><small>${item.detail}</small>`;
      row.addEventListener("click", () => this.handlers.onShopBuy(item.id));
      this.els.shopList.append(row);
    }
  }

  private setUpgrade(
    kind: "slingshot" | "rocket" | "income",
    level: number,
    cost: number,
    coins: number,
    meta: string,
  ): void {
    const btn = this.els[kind];
    btn.querySelector("[data-level]")!.textContent = `Lv ${level}`;
    btn.querySelector("[data-cost]")!.textContent = `${cost}`;
    btn.querySelector("[data-meta]")!.textContent = meta;
    btn.classList.toggle("poor", coins < cost);
  }

  private bind(): void {
    this.els.under13.addEventListener("click", () => this.handlers.onAge("under13"));
    this.els.plus13.addEventListener("click", () => this.handlers.onAge("13plus"));
    this.els.slingshot.addEventListener("click", () => this.handlers.onUpgrade("slingshot"));
    this.els.rocket.addEventListener("click", () => this.handlers.onUpgrade("rocket"));
    this.els.income.addEventListener("click", () => this.handlers.onUpgrade("income"));
    this.els.hyper.addEventListener("click", () => this.handlers.onHyper());
    this.els.boost.addEventListener("click", () => this.handlers.onBoost());
    this.els.mute.addEventListener("click", () => this.handlers.onMute());
    this.els.shopBtn.addEventListener("click", () => this.handlers.onShopToggle());
    this.els.shopClose.addEventListener("click", () => this.handlers.onShopToggle());
    this.els.resultsClose.addEventListener("click", () => this.handlers.onResultsClose());
    this.els.double.addEventListener("click", () => this.handlers.onDoubleCoins());
  }
}

function template(): string {
  return `
    <div class="age-modal" data-el="age">
      <div class="panel">
        <p class="eyebrow">OrbitFling</p>
        <h1>How old is the pilot?</h1>
        <p>This all-ages game uses clearly labeled test ads and a simulated shop. No real purchases are made.</p>
        <div class="age-actions">
          <button data-el="under13">Under 13</button>
          <button data-el="plus13">13+</button>
        </div>
      </div>
    </div>
    <header class="hud">
      <div class="hud-left">
        <div class="brand">OrbitFling</div>
        <div class="course-line"><span data-el="course"></span> · <span data-el="sky"></span></div>
        <div class="best" data-el="best"></div>
        <div class="chips" data-el="courses"></div>
      </div>
      <div class="speedo" aria-label="Speedometer">
        <div class="dial">
          <div class="needle" data-el="needle"></div>
        </div>
        <div class="speed-read"><span data-el="speed">0</span><small>km/h</small></div>
      </div>
      <div class="hud-right">
        <div class="coin-pill">⬤ <span data-el="coins">0</span></div>
        <button data-el="mute">Mute</button>
        <button data-el="shopBtn">Shop</button>
      </div>
    </header>
    <div class="flight-readout">
      <div data-el="distance">0 m</div>
      <div data-el="parts">Parts 0/4</div>
      <p data-el="hint"></p>
    </div>
    <button class="boost hidden" data-el="boost">Hyper-Booster</button>
    <div class="upgrade-bar" data-el="upgrades">
      <button data-el="slingshot"><span>Slingshot</span><b data-level></b><small data-meta></small><em data-cost></em></button>
      <button data-el="rocket"><span>Rocket</span><b data-level></b><small data-meta></small><em data-cost></em></button>
      <button data-el="income"><span>Income</span><b data-level></b><small data-meta></small><em data-cost></em></button>
      <button data-el="hyper"><span data-el="hyperTitle">Hyper-Booster</span><small data-el="hyperMeta">Watch Test Ad to unlock</small></button>
    </div>
    <div class="results hidden" data-el="results">
      <div class="panel">
        <h2 data-el="resultTitle">Touchdown</h2>
        <p data-el="resultBody"></p>
        <button data-el="double">Test Rewarded Ad · 2x Coins</button>
        <button data-el="resultsClose">Fly again</button>
      </div>
    </div>
    <aside class="shop" data-el="shop">
      <div class="shop-head">
        <h2>Test Shop</h2>
        <button data-el="shopClose">Close</button>
      </div>
      <p class="shop-note">Simulated storefront for all ages. Buttons are labeled TEST and never charge real money.</p>
      <div data-el="shopList"></div>
    </aside>
    <div class="ad-overlay hidden" data-el="ad">
      <div class="panel">
        <p class="eyebrow">TEST REWARDED AD</p>
        <h2 data-el="adLabel">Simulated video</h2>
        <p>This is a clearly labeled test ad. Reward unlocks when the countdown ends.</p>
        <div class="ad-count" data-el="adCount">3</div>
      </div>
    </div>
  `;
}
