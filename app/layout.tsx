import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans } from "next/font/google";
import "./globals.css";

const sans = Instrument_Sans({
	subsets: ["latin"],
	weight: ["400", "500"],
	variable: "--font-instrument",
});
const mono = IBM_Plex_Mono({
	subsets: ["latin"],
	weight: ["400"],
	variable: "--font-plex-mono",
});

export const metadata: Metadata = {
	title: "PCT Tracker",
	description: "Track your Pacific Crest Trail hike",
	icons: { icon: "/fav.png" },
};

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" className={`${sans.variable} ${mono.variable}`}>
			<body>{children}</body>
		</html>
	);
}
