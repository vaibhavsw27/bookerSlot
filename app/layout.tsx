import "./style.css";
export const metadata = {
  creator: "Vaibhav",
  title: "bookerSlot | Demo schedule",
  description: "Choose a demo time and manage your bookings.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
