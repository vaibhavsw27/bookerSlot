import "./style.css";
export const metadata = {
  creator: "Vaibhav",
  title: "BookerSlot | Meetings",
  description: "Choose a meeting time and manage your bookings.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
