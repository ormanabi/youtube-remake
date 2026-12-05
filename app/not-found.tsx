import { ErrorPage } from "@/components/launch/ErrorPage";

export const metadata = { title: "404 Bulunamadı | LahmacunTube", robots: { index: false } };

/** The 2019 "This page isn't available", with a real 404 status. */
export default function NotFound() {
  return (
    <ErrorPage state="404" title="Bu sayfa kullanılamıyor. Üzgünüz.">
      Başka bir şey aramayı deneyin.
    </ErrorPage>
  );
}
