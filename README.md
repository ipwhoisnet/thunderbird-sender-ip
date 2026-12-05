# IPWHOIS.net Sender IP for Thunderbird

Where did this email really come from? The From line can say anything. The Received headers that each mail server adds on the way are much harder to fake. This add-on reads them for you.

## What it does

Open a message and click **Sender IP** in the message header toolbar. You see:

* the IP address that handed the message to the mail system
* its country, region and city
* the network and AS number, and the organization behind it
* the network type, and whether it is a VPN, proxy or Tor exit
* whether the address is on the IPWHOIS.net blacklist
* the path the message took, first server first, each address linked to its full report on ipwhois.net

When the Received headers do not show a public address, the add-on uses the `X-Originating-IP` header that some webmail services add.

**Optional warning.** In the options you can turn on a check of every message you open. A red "!" then appears on the button when the sender IP is on the blacklist. It is off by default.

## Free to use

No sign-up: 200 lookups a day from your connection. A free API key from [ipwhois.net/account/api](https://ipwhois.net/account/api) raises it to 1,000. Add it in the add-on options.

## Privacy

The add-on reads the headers of the message you have open on your computer. It sends only the sender's IP address to ipwhois.net, and only when you click the button, or for every message you open if you turned the check on. It never sends the subject, the addresses, the text or anything else from the message. Private and reserved addresses are never sent. Details: [privacy policy](https://ipwhois.net/privacy-policy).

## Build and test

```
node --test test/lib.test.js
./build.sh            # dist/ipwhois-net-sender-ip-<version>.xpi
```

Thunderbird 128 or newer. To try it, open *Tools, Developer Tools, Debug Add-ons, Load Temporary Add-on* and pick `src/manifest.json`.

## License

MIT. Geist fonts: SIL Open Font License 1.1, see `src/fonts/NOTICE.txt`.
