# Put an intake form on a staging page

1. Use a staging site, a test business and an authorized test contact. Check automated follow-up rules first. A form submission can trigger calls, texts or email.
2. In Plugins → Add New Plugin install and activate [KaiCalls AI Intake](https://wordpress.org/plugins/kaicalls-ai-intake/). Generate the dedicated WordPress public and secret keys in KaiCalls. In Settings → AI Intake enter both, then **Save & Test Connection**. Never put keys in page content.
3. Create a private draft. In the WordPress code editor insert [shortcode.txt](./shortcode.txt), or add a Shortcode block containing only `[kaicalls_ai_intake_form]`. Preview as an authorized tester. Keep existing public forms unchanged.
4. Submit a fictional request labeled Blue Tent. Open the expected KaiCalls business and locate the new lead by time and test identity. Check the WordPress dashboard widget too. A success banner alone is insufficient.
5. If the shortcode displays as text, verify activation and block type. If a lead is missing, confirm the key pair belongs to the intended business before retrying. Remove the private draft when finished.

[Plugin source and setup](https://github.com/KaiCalls/kaicalls-wordpress)
