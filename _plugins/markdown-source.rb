# frozen_string_literal: true

# llms-full.txt is made from the same files as the pages, so the two cannot drift apart.
module MarkdownSource
  CHART = /\{% include (charts\/\S+) %\}/.freeze

  # The Markdown behind a page: links made absolute, charts as the Mermaid text they were drawn from
  def markdown_source(url)
    site = @context.registers[:site]
    doc = (site.posts.docs + site.collections['tabs'].docs + site.pages).find { |d| d.url == url }
    text = File.read(File.expand_path(doc.path, site.source)).sub(Jekyll::Document::YAML_FRONT_MATTER_REGEXP, '')
    text = text.gsub(CHART) do
      chart = File.read(File.join(site.source, '_includes', Regexp.last_match(1)))
      "```mermaid\n#{chart[/Mermaid from:\n(.*?)\n\{%- endcomment/m, 1]}\n```"
    end
    text = Liquid::Template.parse(text).render!(site.site_payload, registers: { site: site, page: doc.data })
    text.gsub(/^\{: [^}]*\}\n?/, '').gsub('&nbsp;', ' ').gsub('](/', "](#{site.config['url']}/").strip
  end
end

Liquid::Template.register_filter(MarkdownSource)
