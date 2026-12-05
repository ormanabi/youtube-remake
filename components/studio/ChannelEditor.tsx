"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { removeAvatars, resizeAvatar, uploadAvatar } from "@/lib/accounts/avatar";
import { removeBanners, resizeBanner, uploadBanner } from "@/lib/channels/banner";
import type { Channel } from "@/lib/channels/types";
import {
  CHANNEL_DESCRIPTION_MAX,
  CHANNEL_LINKS_MAX,
  CHANNEL_LINK_TITLE_MAX,
  CHANNEL_LINK_URL_MAX,
  CHANNEL_NAME_MAX,
  HANDLE_COOLDOWN_DAYS,
  HANDLE_MAX,
  channelErrorText,
  cooldownText,
  handleCooldown,
  linkProblem,
  normalizeHandle,
  type ChannelLink,
} from "@/lib/channels/validation";
import { useSession } from "@/lib/store/session";
import { createClient } from "@/lib/supabase/client";
import { Avatar, normalizeStorageUrl } from "../Avatar";
import { FormError, TextField } from "../auth/fields";
import { ChannelAbout, ChannelHeader, NoVideos, type ChannelTab } from "../channel/ChannelHeader";
import { handleNote, useHandleCheck } from "./useHandleCheck";

function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-b border-divider py-6 last:border-0 md:grid md:grid-cols-[220px_1fr] md:gap-8">
      <div className="mb-4 md:mb-0">
        <h2 className="text-[16px] font-medium leading-[22px] text-text">{title}</h2>
        {description && <p className="mt-1 text-[13px] leading-[18px] text-text-2">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const sameLinks = (a: ChannelLink[], b: ChannelLink[]) =>
  a.length === b.length && a.every((l, i) => l.title === b[i].title && l.url === b[i].url);

/**
 * Channel customization: name, handle, description, links, picture and banner,
 * with a live preview that uses the same header as the public page.
 * With `disabled` it renders as a preview (database not connected).
 */
export function ChannelEditor({ channel, disabled }: { channel: Channel; disabled?: boolean }) {
  const router = useRouter();
  const avatarInput = useRef<HTMLInputElement>(null);
  const bannerInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(channel.name);
  const [handle, setHandle] = useState(channel.handle);
  const [description, setDescription] = useState(channel.description);
  const [links, setLinks] = useState<ChannelLink[]>(channel.links);
  const [avatarUrl, setAvatarUrl] = useState(channel.avatarUrl);
  const [bannerUrl, setBannerUrl] = useState(channel.bannerUrl);
  const [savedHandle, setSavedHandle] = useState(channel.handle);
  const [handleChangedAt, setHandleChangedAt] = useState(channel.handleChangedAt);

  const [previewTab, setPreviewTab] = useState<ChannelTab>("about");
  const [imageBusy, setImageBusy] = useState<"avatar" | "banner" | null>(null);
  const [imageError, setImageError] = useState<{ which: "avatar" | "banner"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const cooldown = handleCooldown(handleChangedAt);
  const cooldownMessage = cooldownText(cooldown);
  const status = useHandleCheck(handle, savedHandle);
  const note = handleNote(status);
  const wantedHandle = normalizeHandle(handle);
  const handleChanged = wantedHandle !== savedHandle;

  const dirty =
    name !== channel.name || handleChanged || description !== channel.description || !sameLinks(links, channel.links);

  const live: Channel = {
    ...channel,
    name: name.trim() || savedHandle,
    handle: status.state === "invalid" || !wantedHandle ? savedHandle : wantedHandle,
    description: description.trim(),
    links: links.filter((l) => linkProblem(l) === null),
    avatarUrl,
    bannerUrl,
  };

  async function pickAvatar(file: File | undefined) {
    if (!file) return;
    setImageError(null);
    const supabase = createClient();
    if (!supabase) return setImageError({ which: "avatar", message: "database not connected" });
    setImageBusy("avatar");
    try {
      const blob = await resizeAvatar(file);
      const rawUrl = await uploadAvatar(supabase, channel.ownerId, blob);
      const url = normalizeStorageUrl(rawUrl) ?? rawUrl;
      // The channel picture follows the profile picture (a trigger in migration 004).
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", channel.ownerId);
      if (error) throw new Error(error.message);
      setAvatarUrl(url);
      useSession.setState((s) => (s.user ? { user: { ...s.user, avatarUrl: url } } : s));
      router.refresh();
    } catch (e) {
      setImageError({ which: "avatar", message: e instanceof Error ? e.message : "Fotoğraf yüklenemedi." });
    } finally {
      setImageBusy(null);
      if (avatarInput.current) avatarInput.current.value = "";
    }
  }

  async function removeAvatar() {
    const supabase = createClient();
    if (!supabase) return;
    setImageBusy("avatar");
    await removeAvatars(supabase, channel.ownerId);
    const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", channel.ownerId);
    setImageBusy(null);
    if (error) return setImageError({ which: "avatar", message: error.message });
    setAvatarUrl(null);
    useSession.setState((s) => (s.user ? { user: { ...s.user, avatarUrl: null } } : s));
    router.refresh();
  }

  async function pickBanner(file: File | undefined) {
    if (!file) return;
    setImageError(null);
    const supabase = createClient();
    if (!supabase) return setImageError({ which: "banner", message: "database not connected" });
    setImageBusy("banner");
    try {
      const blob = await resizeBanner(file);
      const rawUrl = await uploadBanner(supabase, channel.ownerId, blob);
      const url = normalizeStorageUrl(rawUrl) ?? rawUrl;
      const { error } = await supabase.from("channels").update({ banner_url: url }).eq("id", channel.id);
      if (error) throw new Error(error.message);
      setBannerUrl(url);
      router.refresh();
    } catch (e) {
      setImageError({ which: "banner", message: e instanceof Error ? e.message : "Kapak fotoğrafı yüklenemedi." });
    } finally {
      setImageBusy(null);
      if (bannerInput.current) bannerInput.current.value = "";
    }
  }

  async function removeBanner() {
    const supabase = createClient();
    if (!supabase) return;
    setImageBusy("banner");
    await removeBanners(supabase, channel.ownerId);
    const { error } = await supabase.from("channels").update({ banner_url: null }).eq("id", channel.id);
    setImageBusy(null);
    if (error) return setImageError({ which: "banner", message: error.message });
    setBannerUrl(null);
    router.refresh();
  }

  function setLink(i: number, patch: Partial<ChannelLink>) {
    setLinks((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (handleChanged && !cooldown.canChange) return setError(cooldownMessage);
    if (status.state === "invalid" || status.state === "taken") return setError(note.error!);
    if (name.trim().length > CHANNEL_NAME_MAX) return setError(`Use at most ${CHANNEL_NAME_MAX} characters for the name.`);
    if (description.length > CHANNEL_DESCRIPTION_MAX) {
      return setError(`Use at most ${CHANNEL_DESCRIPTION_MAX} characters for the description.`);
    }
    const kept = links.filter((l) => l.title.trim() || l.url.trim());
    for (const link of kept) {
      const problem = linkProblem(link);
      if (problem) return setError(problem);
    }
    const supabase = createClient();
    if (!supabase) return setError("database not connected");

    setBusy(true);
    if (handleChanged) {
      const { data, error } = await supabase.rpc("set_channel_handle", { new_handle: wantedHandle });
      if (error) {
        setBusy(false);
        if (error.message.includes("handle_cooldown") && error.details) {
          setHandleChangedAt(new Date(new Date(error.details).getTime() - HANDLE_COOLDOWN_DAYS * 86400000).toISOString());
        }
        return setError(channelErrorText(error.message));
      }
      setSavedHandle(typeof data === "string" ? data : wantedHandle);
      setHandleChangedAt(new Date().toISOString());
    }

    const { error } = await supabase
      .from("channels")
      .update({
        name: name.trim() || savedHandle,
        description: description.trim(),
        links: kept.map((l) => ({ title: l.title.trim(), url: l.url.trim() })),
      })
      .eq("id", channel.id);
    setBusy(false);
    if (error) return setError(channelErrorText(error.message));
    setSaved(true);
    router.refresh();
  }

  return (
    <div>
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[12px] font-medium uppercase tracking-[0.5px] text-text-2">Canlı önizleme</h2>
          {!disabled && (
            <Link href={`/@${savedHandle}`} className="link text-[14px]">
              Kanalı görüntüle
            </Link>
          )}
        </div>
        <div className="overflow-hidden rounded-sm border border-divider bg-page">
          <ChannelHeader
            channel={live}
            tab={previewTab}
            isOwner
            preview
            onTab={setPreviewTab}
            bannerPlaceholder="Henüz kapak fotoğrafı yok"
          />
          {previewTab === "about" ? <ChannelAbout channel={live} /> : <NoVideos isOwner />}
        </div>
      </div>

      <div className="bg-surface px-4 sm:px-8">
        <Section title="Kapak resmi" description="PNG, JPG veya WebP, en fazla 6 MB. 2560 x 423 boyutuna kırpılıp WebP olarak kaydedilir.">
          <div className="flex flex-wrap gap-2">
            <input
              ref={bannerInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => pickBanner(e.target.files?.[0])}
            />
            <button
              type="button"
              disabled={disabled || imageBusy !== null}
              onClick={() => bannerInput.current?.click()}
              className="btn-blue"
            >
              {imageBusy === "banner" ? "Yükleniyor..." : bannerUrl ? "Değiştir" : "Yükle"}
            </button>
            {bannerUrl && (
              <button type="button" disabled={disabled || imageBusy !== null} onClick={removeBanner} className="btn-text">
                Kaldır
              </button>
            )}
          </div>
          <p className="mt-2 text-[13px] text-text-2">Telefonlarda kapak resminin tamamı üst ve alt şeritlerle gösterilir.</p>
          {imageError?.which === "banner" && (
            <p role="alert" className="mt-3 text-[13px] text-error">
              {imageError.message}
            </p>
          )}
        </Section>

        <Section title="Profil fotoğrafı" description="Kanalınız ve hesabınız tek bir fotoğrafı paylaşır. PNG, JPG veya WebP, en fazla 2 MB.">
          <div className="flex items-center gap-6">
            <Avatar name={live.name} url={avatarUrl} size={80} />
            <div className="flex flex-wrap gap-2">
              <input
                ref={avatarInput}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => pickAvatar(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={disabled || imageBusy !== null}
                onClick={() => avatarInput.current?.click()}
                className="btn-blue"
              >
                {imageBusy === "avatar" ? "Yükleniyor..." : "Değiştir"}
              </button>
              {avatarUrl && (
                <button type="button" disabled={disabled || imageBusy !== null} onClick={removeAvatar} className="btn-text">
                  Kaldır
                </button>
              )}
            </div>
          </div>
          {imageError?.which === "avatar" && (
            <p role="alert" className="mt-3 text-[13px] text-error">
              {imageError.message}
            </p>
          )}
        </Section>

        <form onSubmit={save}>
          <Section title="Kanal adı ve kullanıcı adı" description="Kanal adınız ve @kullanıcı_adınız herkese açıktır.">
            <div className="max-w-[440px] space-y-5">
              <TextField
                label="Kanal adı"
                value={name}
                maxLength={CHANNEL_NAME_MAX}
                disabled={disabled}
                onChange={(e) => setName(e.target.value)}
              />
              <TextField
                label="Kullanıcı adı (@handle)"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={HANDLE_MAX + 1}
                value={handle}
                disabled={disabled || !cooldown.canChange}
                onChange={(e) => setHandle(e.target.value)}
                hint={
                  cooldownMessage ??
                  (note.hint === "Available" || note.hint === "Your current handle"
                    ? `Kanal adresiniz: /@${live.handle}`
                    : note.hint)
                }
                error={note.error}
              />
              {cooldown.canChange && (
                <p className="px-1 text-[12px] leading-4 text-text-2">
                  Değişiklikten sonra tekrar değiştirmek için {HANDLE_COOLDOWN_DAYS} gün beklemeniz gerekir.
                </p>
              )}
            </div>
          </Section>

          <Section title="Açıklama" description="Kanalınızın Hakkında sekmesinde gösterilir.">
            <div className="max-w-[560px]">
              <textarea
                aria-label="Açıklama"
                className="field min-h-[120px] text-[14px]"
                maxLength={CHANNEL_DESCRIPTION_MAX}
                value={description}
                disabled={disabled}
                onChange={(e) => setDescription(e.target.value)}
              />
              <p className="mt-1 text-right text-[12px] text-text-2">
                {description.length}/{CHANNEL_DESCRIPTION_MAX}
              </p>
            </div>
          </Section>

          <Section title="Bağlantılar" description={`Hakkında sekmesinde en fazla ${CHANNEL_LINKS_MAX} bağlantı. Yalnızca https.`}>
            <div className="max-w-[560px] space-y-4">
              {links.map((link, i) => (
                <div key={i} className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="sm:w-[180px]">
                    <TextField
                      label="Başlık"
                      value={link.title}
                      maxLength={CHANNEL_LINK_TITLE_MAX}
                      disabled={disabled}
                      onChange={(e) => setLink(i, { title: e.target.value })}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <TextField
                      label="URL"
                      type="url"
                      inputMode="url"
                      value={link.url}
                      maxLength={CHANNEL_LINK_URL_MAX}
                      disabled={disabled}
                      onChange={(e) => setLink(i, { url: e.target.value })}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => setLinks((all) => all.filter((_, j) => j !== i))}
                    className="btn-text self-end sm:self-center"
                  >
                    Kaldır
                  </button>
                </div>
              ))}
              {links.length < CHANNEL_LINKS_MAX && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setLinks((all) => [...all, { title: "", url: "https://" }])}
                  className="btn-text !px-0 !text-[var(--link)] disabled:opacity-50"
                >
                  + Bağlantı ekle
                </button>
              )}
            </div>
          </Section>

          <div className="flex flex-wrap items-center justify-end gap-4 py-4">
            {saved && !dirty && <span className="text-[14px] text-text-2">Kaydedildi</span>}
            <FormError message={error} />
            <button type="submit" disabled={disabled || busy || !dirty} className="btn-blue">
              {busy ? "Kaydediliyor..." : "Yayınla"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
