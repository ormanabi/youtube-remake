import { EmptyState } from "@/components/EmptyState";

export const metadata = { title: "Kitaplık | LahmacunTube" };

export default function Library() {
  return (
    <EmptyState
      title="Kitaplığınız boş."
      hint="İzlediğiniz videolar Geçmiş'te, takip ettiğiniz kanallar ise Abonelikler'de görünür."
      cards={0}
    />
  );
}
