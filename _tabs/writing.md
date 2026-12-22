---
title: Writing
description: Articles by Yogendra Jaiswal on backend reliability, SQL isolation, idempotent APIs, Redis, TypeScript, and building and verifying AI coding agents.
seo:
  type: CollectionPage
icon: fas fa-pen-to-square
order: 2
---

{% assign posts = site.posts | where_exp: 'post', 'post.hidden != true' %}
{% include post-rows.html posts=posts desc=true %}
