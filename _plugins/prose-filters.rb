# frozen_string_literal: true

# Article furniture, added while building so the page does not move when scripts arrive.
module ProseFilters
  # Heading links, and a bar with the language and a copy button on each code block
  def prose(html, copy_button)
    html = html.gsub(%r{<(h[23]) id="([^"]+)"([^>]*)>(.*?)</\1>}m) do
      tag, id, rest, text = Regexp.last_match.captures
      label = text.gsub(/<[^>]+>/, '').gsub('"', '&quot;')
      %(<#{tag} id="#{id}"#{rest}>#{text}<a class="anchor" href="##{id}" aria-label="Link to #{label}">#</a></#{tag}>)
    end
    html.gsub(/<div class="(?:language-(\S+) )?highlighter-rouge">/) do |open|
      lang = Regexp.last_match(1)
      lang = '' if lang.nil? || %w[text plaintext].include?(lang)
      %(#{open}<div class="code-bar"><span>#{lang}</span>#{copy_button}</div>)
    end
  end

  # The contents list: one entry per h2, or nothing for a short page
  def contents(html)
    heads = html.scan(%r{<h2 id="([^"]+)"[^>]*>(.*?)</h2>}m)
    return '' if heads.size < 3

    heads.map { |id, text| %(<li><a href="##{id}">#{text.gsub(/<[^>]+>/, '')}</a></li>) }.join
  end
end

Liquid::Template.register_filter(ProseFilters)
