# Can Muse post for us with Claude? (#670)

Researched 2026-12-09. Question from #670: "Check if we can plug in Muse to post with Claude". The posts in question are the Instagram Carousels (`data/instagram/{slug}/`) and the Pinterest pins (`data/pinterest/`) the site already produces.

## Recommendation

**Do not plug in Muse.** It is not a posting service Claude can call. It is another AI agent, driven by a person in chat, and it offers nothing for Instagram or Pinterest that Claude cannot reach directly. Nothing changes in the repo. If we later want Claude to post the Carousels itself, that is a spec change (the spec says DMD never posts to Instagram) and it goes through the Instagram Graph API or a scheduler with a Claude connector, not through Muse.

## What "Muse" is

The plausible meaning is **Muse, Meta's personal AI agent**, launched 2026-09-08 in the US on iOS, Android and muse.ai, then Singapore, Australia, the UK and the EU (2026-12-07). It runs on a Meta-hosted VM, connects to the user's own apps, and asks before sensitive actions. Free tier plus subscriptions at $20 and $100 a month (Wikipedia, citing Axios). Meta's announcements name no Canada launch; it may arrive under the "rolling out around the world" post, but it is not confirmed for a Montréal account today.

A less likely meaning is **Muse, the $29 Mac app** for saving pictures and links. It imports Pinterest boards and ships its own MCP server, but that server only reads and organises boards; it cannot pin. It does not help us post.

## Findings

| Question | Answer | Source |
|---|---|---|
| Does Muse expose an API or MCP server Claude could call? | No. Meta documents none; Muse is a consumer chat agent. | Meta newsroom, Wikipedia |
| Does Muse accept connectors? | Yes, it connects to the user's apps; third parties document adding their own MCP endpoints to Muse as custom connectors. Muse is the client, not the server. | Meta newsroom; Blotato, OneUp (vendor claims) |
| Can Muse publish to Instagram natively? | Not in Meta's own announcements: Instagram is connected for reading (the recipe Reel example). One vendor claims Muse can post to Facebook and Instagram alone; unconfirmed, and nothing says carousels. | Meta newsroom; OneUp |
| Pinterest? | Only through a third-party connector (Blotato, OneUp, Postiz and others). | Vendor pages |
| Auth | The user's Meta account, Accounts Center for Facebook/Instagram/Threads, credentials in Muse's secure store; third-party connectors take that vendor's API key. | Meta newsroom; vendor pages |
| Claude or Anthropic mentioned? | No. | All pages read |

The "post to social with Muse" pages found by search are all scheduler vendors (Blotato, OneUp, Postiz, PostEverywhere, Upload-Post) marketing their own MCP servers to Muse users. The same vendors, and Buffer, Hootsuite and Metricool, offer the same servers to Claude directly. Muse would add a second agent in the middle and nothing else.

## Why it does not fit DMD

- **Instagram is posted by hand, by design.** The spec (Instagram section) says the author posts each Carousel; DMD never posts to Instagram and does not track it. Muse would not change that rule, and the rule would have to change first.
- **Pinterest is already automated.** `pinterest-pin-rotation.yml` posts the approved queue daily with the Pinterest API and a token `token-refresh.yml` keeps alive. Muse adds nothing there.
- **No unattended path.** Muse runs in a person's chat and asks before acting, so it cannot be a step in a GitHub Actions job or an Author Session.
- **Availability.** Not confirmed in Canada.

## What it would take, if we want Claude to post Carousels

1. Change the spec: Instagram posting moves from "by hand" to an approved step (for example after the Carousel is reviewed, like the Pinterest queue).
2. Either call the Instagram Graph API from a script (needs a Business or Creator account linked to a Facebook Page, a Meta app with `instagram_content_publish`, images at public URLs, 2 to 10 items per carousel), or connect a scheduler that has a Claude connector and supports Instagram carousels.

That is an author decision, so no follow-up issue is opened from this research.

## Sources

- Meta, "Introducing Muse": https://about.fb.com/news/2026/09/introducing-muse-personal-ai-agent/
- Meta, "Muse Is Rolling Out to More People Around the World": https://about.fb.com/news/2026/11/muse-is-rolling-out-to-more-people-around-the-world-muse-does-the-work-you-stay-in-control/
- Meta, "Meet Muse: Your Personal AI Agent, Now in the EU": https://about.fb.com/news/2026/12/meet-muse-your-personal-ai-agent-now-in-the-eu/
- Wikipedia, "Muse (AI agent)": https://en.wikipedia.org/wiki/Muse_(AI_agent)
- Meta Help Center, "How Muse works with Connectors" (did not render for us): https://www.meta.com/help/artificial-intelligence/1687253048996149/
- Vendor pages (unverified claims): https://www.blotato.com/meta-muse, https://www.oneupapp.io/blog/how-to-post-to-social-media-via-claude-ai
- Muse Mac app Pinterest MCP: https://www.theodorehq.com/muse/blog/posts/pinterest-mcp
