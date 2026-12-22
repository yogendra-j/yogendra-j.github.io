---
title: Work
description: Case studies by Yogendra Jaiswal on an enterprise AI workflow platform, an OpenCode agent orchestrator, and benchmarking coding agents on real pull requests.
seo:
  type: CollectionPage
icon: fas fa-diagram-project
order: 1
---

{% include work-rows.html %}

## Open source
{: .sect }

<ul class="repos">
  {% for repo in site.data.work.open_source %}
    <li>
      <a href="{{ repo.url }}">{{ repo.name }}{% include icon.html name="out" %}</a>
      <p>{{ repo.summary }}{% if repo.live_url %} <a href="{{ repo.live_url }}">Live demo{% include icon.html name="out" %}</a>{% endif %}</p>
    </li>
  {% endfor %}
</ul>
