import "./style.css";
export const metadata = {
  creator: "Vaibhav",
  title: "BookerSlot | Sessions",
  description: "Choose a session time and manage your bookings.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
