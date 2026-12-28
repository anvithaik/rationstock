"use client";

import {
  CheckIcon,
  Loader2Icon,
  MessageSquareIcon,
  MicIcon,
  PencilIcon,
  PlusIcon,
  SparklesIcon,
  SquareIcon,
  Trash2Icon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { parseVoiceWithRules, saveVoiceStock } from "@/actions/voice";
import { useAskToNotify } from "@/components/dashboard/notify-arrivals";
import { useT } from "@/components/i18n/language-provider";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSpeechRecognition } from "@/hooks/use-speech-recognition";
import {
  CARD_TYPES,
  isItemUnit,
  ITEM_UNITS,
  type CardType,
  type ItemUnit,
} from "@/lib/constants";
import type { StockCell, StockItem } from "@/lib/data/stock";
import type { T, TKey } from "@/lib/i18n/translate";
import { OFFLINE_SAVE_MESSAGE, isOffline } from "@/lib/offline/network";
import { cn } from "@/lib/utils";
import {
  parseQuantity,
  tidyQuantityText,
  STOCK_STATUS_LABELS,
  STOCK_STATUSES,
  type StockRowInput,
  type StockStatus,
} from "@/lib/validations/stock";
import { VOICE_TEXT_LIMIT, type VoiceLanguage } from "@/lib/validations/voice";
import { applyChange } from "@/lib/voice/apply-change";
import { shouldOfferAi, type VoiceUpdate } from "@/lib/voice/parse-rules";
import { canSpeakMalayalam, speak, stopSpeaking } from "@/lib/voice/speak";
import {
  changeSummary,
  classifyAnswer,
  savedSummary,
  type SpeakRow,
} from "@/lib/voice/speech-text";

/** One editable row of the confirm screen. */
type EditRow = {
  key: string;
  cardType: CardType;
  itemId: string;
  quantityText: string;
  unit: ItemUnit;
  status: StockStatus;
  expectedDate: string;
  /** "200 + 50": shown when the said amount was added to / taken from the stock. */
  math: { from: number; sign: "+" | "−"; amount: number } | null;
  /** The math was impossible (e.g. below 0): the owner must fix the row. */
  changeError: string | null;
};

let rowCounter = 0;
const newKey = () => `row-${++rowCounter}`;

function describe(
  row: {
    quantity: number | null;
    unit: string | null;
    status: StockStatus;
  },
  t: T,
): string {
  if (row.status === "out_of_stock") return t("stock.out");
  const unit = row.unit ? t.maybe(`units.${row.unit}`) : "";
  const amount = row.quantity !== null ? `${row.quantity} ${unit} · ` : "";
  return `${amount}${t(STOCK_STATUS_LABELS[row.status])}`;
}

/**
 * /dashboard/voice: speak (or type) -> rule parser -> optional "Try AI" ->
 * editable confirm table with old -> new -> Confirm & Save (spec section 8).
 * "300 കിലോ വന്നു" is ADDED to the current stock (apply-change.ts); the
 * changes are read aloud, and the owner can confirm by voice ("Say yes / no").
 * Nothing is saved until the owner confirms.
 */
export function VoiceAssistant({
  items,
  cells,
  initialAiLeft,
  today,
}: {
  items: StockItem[];
  cells: StockCell[];
  initialAiLeft: number;
  /** Today in India time, "yyyy-MM-dd" (from the server). */
  today: string;
}) {
  const t = useT();
  const router = useRouter();
  const askToNotify = useAskToNotify();
  const [language, setLanguage] = useState<VoiceLanguage>("ml-IN");
  const [defaultCard, setDefaultCard] = useState<CardType>("AAY");
  const [text, setText] = useState("");
  const [rows, setRows] = useState<EditRow[]>([]);
  const [unparsed, setUnparsed] = useState<string[]>([]);
  const [offerAi, setOfferAi] = useState(false);
  const [aiLeft, setAiLeft] = useState(initialAiLeft);
  const [logId, setLogId] = useState<string | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [reading, startReading] = useTransition();
  const [askingAi, setAskingAi] = useState(false);
  const [saving, startSaving] = useTransition();
  const textBox = useRef<HTMLTextAreaElement>(null);

  const appendText = useCallback((said: string) => {
    if (!said) return;
    setText((current) =>
      `${current}${current && !current.endsWith(" ") ? " " : ""}${said}`.slice(
        0,
        VOICE_TEXT_LIMIT,
      ),
    );
  }, []);
  const speech = useSpeechRecognition({ lang: language, onText: appendText });

  const oldCell = (itemId: string, cardType: CardType) =>
    cells.find((c) => c.item_id === itemId && c.card_type === cardType);

  /**
   * Parsed updates -> editable rows. Here the CURRENT stock is read and the
   * said amount is added / taken away / set (apply-change.ts).
   */
  function toRows(updates: VoiceUpdate[]): EditRow[] {
    return updates.map((u) => {
      const old = oldCell(u.item_id, u.card_type);
      const result = applyChange(
        {
          mode: u.mode,
          quantity: u.quantity,
          unit: u.unit,
          status: u.status,
        },
        old ?? null,
        t,
      );
      const quantity = result.ok ? result.quantity : null;
      return {
        key: newKey(),
        cardType: u.card_type,
        itemId: u.item_id,
        quantityText: quantity === null ? "" : String(quantity),
        unit: u.unit,
        status: result.ok ? result.status : u.status,
        expectedDate: u.expected_date ?? "",
        math: result.ok ? result.math : null,
        changeError: result.ok ? null : result.error,
      };
    });
  }

  /** Rows -> what the speech functions need (names, old amount). */
  function toSpeakRows(list: EditRow[]): SpeakRow[] {
    return list.map((row) => {
      const item = items.find((i) => i.id === row.itemId);
      const quantity = parseQuantity(row.quantityText);
      return {
        cardType: row.cardType,
        nameEn: item?.name_en ?? "item",
        nameMl: item?.name_ml ?? item?.name_en ?? "item",
        unit: row.unit,
        status: row.status,
        quantity: quantity === "invalid" ? null : quantity,
        oldQuantity: oldCell(row.itemId, row.cardType)?.quantity ?? null,
        expectedDate:
          row.status === "expected" ? row.expectedDate || null : null,
      };
    });
  }

  /** Speak in the chosen language; English if the phone has no Malayalam voice. */
  function say(build: (lang: "ml" | "en") => string, onEnd?: () => void): void {
    if (language === "ml-IN" && canSpeakMalayalam())
      speak(build("ml"), "ml-IN", onEnd);
    else speak(build("en"), "en-IN", onEnd);
  }

  /** Step 3b: read the changes aloud and ask "Save?" (voice confirm). */
  function announce(list: EditRow[]) {
    if (list.length === 0) return;
    const hasErrors = Object.keys(rowErrors(list)).length > 0;
    if (hasErrors) setShowErrors(true);
    say((lang) => changeSummary(toSpeakRows(list), lang, hasErrors));
  }

  function readStock() {
    if (speech.listening) speech.stop();
    startReading(async () => {
      const result = await parseVoiceWithRules({
        text,
        language,
        defaultCard,
      });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      const { result: parsed, logId: id, aiLeft: left } = result.data;
      const newRows = toRows(parsed.updates);
      setRows(newRows);
      setUnparsed(parsed.unparsed);
      setOfferAi(shouldOfferAi(parsed));
      setLogId(id);
      setAiLeft(left);
      setShowErrors(false);
      if (parsed.updates.length === 0) {
        toast.info(t("owner.voice.nothingFound"));
      } else if (!shouldOfferAi(parsed)) {
        // Everything understood: read it out and ask. (When AI is offered,
        // wait — the owner may still press "Try AI".)
        announce(newRows);
      }
    });
  }

  async function tryAi() {
    setAskingAi(true);
    try {
      const response = await fetch("/api/voice/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language, defaultCard }),
      });
      const body = (await response.json()) as {
        updates?: VoiceUpdate[];
        logId?: string | null;
        aiLeft?: number;
        message?: string;
      };
      if (typeof body.aiLeft === "number") setAiLeft(body.aiLeft);
      if (!response.ok || !body.updates) {
        toast.error(t.maybe(body.message ?? "owner.voice.aiBusy"));
        return;
      }
      if (body.updates.length === 0) {
        toast.info(t("owner.voice.aiNothing"));
        return;
      }
      const newRows = toRows(body.updates);
      setRows(newRows);
      setUnparsed([]);
      setOfferAi(false);
      setLogId(body.logId ?? null);
      toast.success(t("owner.voice.aiFilled"));
      announce(newRows);
    } catch {
      toast.error(t("owner.voice.aiBusy"));
    } finally {
      setAskingAi(false);
    }
  }

  function update(key: string, patch: Partial<EditRow>) {
    // Typing a quantity, or changing what the row is about, replaces the
    // "200 + 50" math: the owner's own value wins.
    const resetsMath =
      "quantityText" in patch ||
      "unit" in patch ||
      "cardType" in patch ||
      "itemId" in patch;
    setRows((current) =>
      current.map((row) =>
        row.key === key
          ? {
              ...row,
              ...patch,
              ...(resetsMath ? { math: null, changeError: null } : {}),
            }
          : row,
      ),
    );
  }

  function addRow() {
    const first = items[0];
    if (!first) return;
    setRows((current) => [
      ...current,
      {
        key: newKey(),
        cardType: defaultCard,
        itemId: first.id,
        quantityText: "",
        unit: isItemUnit(first.default_unit) ? first.default_unit : "kg",
        status: "available",
        expectedDate: "",
        math: null,
        changeError: null,
      },
    ]);
  }

  function discard() {
    stopSpeaking();
    setRows([]);
    setUnparsed([]);
    setOfferAi(false);
    setLogId(null);
    setText("");
    setShowErrors(false);
  }

  /** Problems that block saving, per row key. */
  function rowErrors(list: EditRow[] = rows): Record<string, string> {
    const errors: Record<string, string> = {};
    const set = (key: string, message: TKey) => (errors[key] = t(message));
    const seen = new Set<string>();
    for (const row of list) {
      const quantity = parseQuantity(row.quantityText);
      const pair = `${row.cardType}:${row.itemId}`;
      if (row.changeError) errors[row.key] = row.changeError;
      else if (quantity === "invalid") set(row.key, "owner.grid.errNumber");
      else if (quantity !== null && quantity > 99_999_999)
        set(row.key, "owner.grid.errLarge");
      else if (row.status === "expected" && !row.expectedDate)
        set(row.key, "owner.grid.errDate");
      else if (row.status === "expected" && row.expectedDate < today)
        set(row.key, "owner.grid.errPast");
      else if (seen.has(pair)) set(row.key, "owner.voice.duplicate");
      seen.add(pair);
    }
    return errors;
  }
  const errors = rowErrors();

  function confirmAndSave() {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true);
      toast.error(t("owner.voice.fixRows"));
      return;
    }
    const payload: StockRowInput[] = rows.map((row) => {
      const quantity = parseQuantity(row.quantityText);
      return {
        itemId: row.itemId,
        cardType: row.cardType,
        quantity: quantity === "invalid" ? null : quantity,
        unit: row.unit,
        status: row.status,
        expectedDate: row.status === "expected" ? row.expectedDate : null,
      };
    });
    if (isOffline()) {
      toast.error(t(OFFLINE_SAVE_MESSAGE));
      return;
    }
    const spoken = toSpeakRows(rows);
    stopSpeaking();
    startSaving(async () => {
      const result = await saveVoiceStock(payload, logId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      // Spec 8.5 read-back, in the chosen language.
      say((lang) => savedSummary(spoken, lang));
      toast.success(t("owner.grid.saved"));
      discard();
      // Phase 8: new arrivals → "Tell customers?" (no arrivals → nothing).
      askToNotify(result.data.arrivals);
      router.refresh();
    });
  }

  /**
   * Voice confirm (decision: the owner PRESSES "Say yes / no", then speaks).
   * One sentence only; "no" wins over "yes" ("save cheyyanda").
   */
  function handleAnswer(said: string) {
    const answer = classifyAnswer(said);
    if (answer === "yes") {
      confirmAndSave();
    } else if (answer === "no") {
      toast.info(t("owner.voice.notSaved"));
      say((lang) =>
        lang === "ml"
          ? "ശരി, സേവ് ചെയ്തില്ല. മാറ്റങ്ങൾ വരുത്തിക്കോളൂ."
          : "Okay, not saved. You can change the rows.",
      );
    } else {
      toast.error(t("owner.voice.heard", { said }));
    }
  }
  const answer = useSpeechRecognition({
    lang: language,
    onText: handleAnswer,
    continuous: false,
  });

  function listenForAnswer() {
    if (speech.listening) speech.stop();
    stopSpeaking(); // don't hear our own voice
    answer.start();
  }

  const busy = reading || askingAi || saving;

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Speak or type */}
      <section className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">
              {t("owner.voice.language")}
            </span>
            <div
              className="flex rounded-lg border p-0.5"
              role="group"
              aria-label={t("owner.voice.speechLanguage")}
            >
              {(
                [
                  ["ml-IN", "മലയാളം"],
                  ["en-IN", "English"],
                ] as const
              ).map(([code, label]) => (
                <Button
                  key={code}
                  type="button"
                  variant={language === code ? "default" : "ghost"}
                  aria-pressed={language === code}
                  onClick={() => setLanguage(code)}
                  disabled={speech.listening}
                >
                  <span lang={code.slice(0, 2)}>{label}</span>
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="voice-card" className="text-sm font-medium">
              {t("owner.voice.card")}
            </label>
            <NativeSelect
              id="voice-card"
              value={defaultCard}
              onChange={(e) => {
                const card = CARD_TYPES.find((c) => c === e.target.value);
                if (card) setDefaultCard(card);
              }}
            >
              {CARD_TYPES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </NativeSelect>
          </div>
        </div>

        {speech.supported ? (
          <div className="flex flex-col items-center gap-2 py-2">
            <button
              type="button"
              onClick={speech.listening ? speech.stop : speech.start}
              aria-pressed={speech.listening}
              aria-label={
                speech.listening
                  ? t("owner.voice.stop")
                  : t("owner.voice.start")
              }
              className={cn(
                "relative flex size-20 items-center justify-center rounded-full text-primary-foreground shadow-lg outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
                speech.listening ? "bg-destructive" : "bg-primary",
              )}
            >
              {speech.listening && (
                <span
                  className="absolute inset-0 animate-ping rounded-full bg-destructive/40"
                  aria-hidden
                />
              )}
              {speech.listening ? (
                <SquareIcon className="relative size-8" aria-hidden />
              ) : (
                <MicIcon className="relative size-9" aria-hidden />
              )}
            </button>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {speech.listening
                ? t("owner.voice.listeningTap")
                : t("owner.voice.tapSpeak")}
            </p>
            {speech.interim && (
              <p className="text-center text-sm text-muted-foreground italic">
                {speech.interim}
              </p>
            )}
            {speech.error && (
              <p role="alert" className="text-center text-sm text-destructive">
                {speech.error}
              </p>
            )}
          </div>
        ) : (
          <p className="rounded-lg bg-muted p-3 text-sm">
            {t("owner.voice.noVoice")}
          </p>
        )}

        <div className="flex flex-col gap-1">
          <label htmlFor="voice-text" className="text-sm font-medium">
            {speech.supported
              ? t("owner.voice.whatYouSaid")
              : t("owner.voice.typeUpdate")}
          </label>
          <Textarea
            id="voice-text"
            ref={textBox}
            rows={3}
            maxLength={VOICE_TEXT_LIMIT}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t("owner.voice.placeholder")}
          />
          <span className="self-end text-xs text-muted-foreground">
            {text.length}/{VOICE_TEXT_LIMIT}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            onClick={readStock}
            disabled={busy || text.trim() === ""}
            size="lg"
          >
            {reading && <Loader2Icon className="animate-spin" aria-hidden />}
            {t("owner.voice.read")}
          </Button>
          <Button variant="outline" onClick={discard} disabled={busy}>
            {t("owner.voice.clear")}
          </Button>
        </div>

        {(unparsed.length > 0 || offerAi) && (
          <div className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            {unparsed.length > 0 && (
              <p>
                {t("owner.voice.notUnderstood")}{" "}
                <strong>{unparsed.join(" · ")}</strong>
              </p>
            )}
            {offerAi &&
              (aiLeft > 0 ? (
                <Button
                  variant="outline"
                  className="w-fit"
                  onClick={tryAi}
                  disabled={busy}
                >
                  {askingAi ? (
                    <Loader2Icon className="animate-spin" aria-hidden />
                  ) : (
                    <SparklesIcon aria-hidden />
                  )}
                  {t("owner.voice.tryAi", { n: aiLeft })}
                </Button>
              ) : (
                <p>{t("owner.voice.aiUsedUp")}</p>
              ))}
          </div>
        )}
      </section>

      {/* 2. Confirm before saving */}
      {rows.length > 0 && (
        <section
          className="flex flex-col gap-3"
          aria-labelledby="confirm-heading"
        >
          <h2 id="confirm-heading" className="text-lg font-semibold">
            {t("owner.voice.check")}
          </h2>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => {
              const old = oldCell(row.itemId, row.cardType);
              const error = showErrors ? errors[row.key] : undefined;
              const quantity = parseQuantity(row.quantityText);
              const newText = describe(
                {
                  quantity: quantity === "invalid" ? null : quantity,
                  unit: row.unit,
                  status: row.status,
                },
                t,
              );
              const oldText = old ? describe(old, t) : t("owner.voice.notSet");
              const changed = newText !== oldText;
              const id = `voice-${row.key}`;
              return (
                <li
                  key={row.key}
                  className={cn(
                    "flex flex-col gap-3 rounded-xl border bg-card p-3",
                    changed && "border-primary/50",
                    error && "border-destructive",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm">
                      <span className="text-muted-foreground">{oldText}</span>
                      {" → "}
                      <span
                        className={cn(
                          "font-semibold",
                          changed && "rounded bg-amber-100 px-1 text-amber-900",
                        )}
                      >
                        {newText}
                      </span>
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("owner.voice.removeRow")}
                      onClick={() =>
                        setRows((r) => r.filter((x) => x.key !== row.key))
                      }
                    >
                      <Trash2Icon aria-hidden />
                    </Button>
                  </div>
                  {row.math && (
                    <p className="-mt-2 text-sm text-muted-foreground">
                      {row.math.sign === "+"
                        ? t("owner.voice.arrived")
                        : t("owner.voice.givenOut")}
                      :{" "}
                      <span className="font-medium text-foreground tabular-nums">
                        {row.math.from} {row.math.sign} {row.math.amount} ={" "}
                        {row.quantityText} {t(`units.${row.unit}`)}
                      </span>
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    <Labeled
                      id={`${id}-card`}
                      label={t("owner.voice.cardLabel")}
                    >
                      <NativeSelect
                        id={`${id}-card`}
                        value={row.cardType}
                        onChange={(e) => {
                          const card = CARD_TYPES.find(
                            (c) => c === e.target.value,
                          );
                          if (card) update(row.key, { cardType: card });
                        }}
                      >
                        {CARD_TYPES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </NativeSelect>
                    </Labeled>
                    <Labeled id={`${id}-item`} label={t("owner.cardInfo.item")}>
                      <NativeSelect
                        id={`${id}-item`}
                        value={row.itemId}
                        onChange={(e) =>
                          update(row.key, { itemId: e.target.value })
                        }
                      >
                        {items.map((item) => (
                          <option key={item.id} value={item.id}>
                            {t.lang === "ml" ? item.name_ml : item.name_en}
                          </option>
                        ))}
                      </NativeSelect>
                    </Labeled>
                    <Labeled id={`${id}-qty`} label={t("owner.grid.quantity")}>
                      <Input
                        id={`${id}-qty`}
                        inputMode="decimal"
                        value={row.quantityText}
                        aria-invalid={!!error}
                        onChange={(e) =>
                          update(row.key, {
                            quantityText: tidyQuantityText(e.target.value),
                          })
                        }
                      />
                    </Labeled>
                    <Labeled id={`${id}-unit`} label={t("owner.grid.unit")}>
                      <NativeSelect
                        id={`${id}-unit`}
                        value={row.unit}
                        onChange={(e) => {
                          if (isItemUnit(e.target.value))
                            update(row.key, { unit: e.target.value });
                        }}
                      >
                        {ITEM_UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {t(`units.${unit}`)}
                          </option>
                        ))}
                      </NativeSelect>
                    </Labeled>
                    <Labeled id={`${id}-status`} label={t("owner.grid.status")}>
                      <NativeSelect
                        id={`${id}-status`}
                        value={row.status}
                        onChange={(e) => {
                          const status = STOCK_STATUSES.find(
                            (s) => s === e.target.value,
                          );
                          if (status) update(row.key, { status });
                        }}
                      >
                        {STOCK_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {t(STOCK_STATUS_LABELS[status])}
                          </option>
                        ))}
                      </NativeSelect>
                    </Labeled>
                  </div>
                  {row.status === "expected" && (
                    <div className="sm:max-w-56">
                      <Labeled
                        id={`${id}-date`}
                        label={t("owner.grid.expectedOn")}
                      >
                        <Input
                          id={`${id}-date`}
                          type="date"
                          min={today}
                          value={row.expectedDate}
                          aria-invalid={!row.expectedDate}
                          className={cn(
                            !row.expectedDate && "border-destructive",
                          )}
                          onChange={(e) =>
                            update(row.key, { expectedDate: e.target.value })
                          }
                        />
                      </Labeled>
                    </div>
                  )}
                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <Button variant="ghost" className="w-fit" onClick={addRow}>
            <PlusIcon aria-hidden />
            {t("owner.voice.addRow")}
          </Button>

          <div className="sticky bottom-16 z-10 flex flex-wrap items-center gap-2 rounded-xl border bg-background/95 p-3 shadow-lg backdrop-blur md:bottom-4">
            <Button size="lg" onClick={confirmAndSave} disabled={busy}>
              {saving ? (
                <Loader2Icon className="animate-spin" aria-hidden />
              ) : (
                <CheckIcon aria-hidden />
              )}
              {t("owner.voice.confirmSave")}
            </Button>
            {answer.supported && (
              <Button
                variant="secondary"
                size="lg"
                onClick={answer.listening ? answer.stop : listenForAnswer}
                disabled={busy}
                aria-pressed={answer.listening}
              >
                {answer.listening ? (
                  <SquareIcon aria-hidden />
                ) : (
                  <MessageSquareIcon aria-hidden />
                )}
                {answer.listening
                  ? t("owner.voice.listening")
                  : t("owner.voice.sayYesNo")}
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => announce(rows)}
              disabled={busy}
            >
              <Volume2Icon aria-hidden />
              {t("owner.voice.readAgain")}
            </Button>
            <Button
              variant="outline"
              onClick={() => textBox.current?.focus()}
              disabled={busy}
            >
              <PencilIcon aria-hidden />
              {t("owner.voice.edit")}
            </Button>
            <Button variant="ghost" onClick={discard} disabled={busy}>
              <XIcon aria-hidden />
              {t("owner.voice.discard")}
            </Button>
            {answer.listening && (
              <p
                className="w-full text-sm text-muted-foreground"
                aria-live="polite"
              >
                {t("owner.voice.sayToSave")}
              </p>
            )}
            {answer.error && (
              <p role="alert" className="w-full text-sm text-destructive">
                {answer.error}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Labeled({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  );
}
