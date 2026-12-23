# frozen_string_literal: true

require 'open3'

# Real dates from git for pages that are not posts. Posts get theirs in posts-lastmod-hook.rb.
LISTS = {
  '/' => %w[index.html _layouts/home.html _data/work.yml _posts],
  '/projects/' => %w[_tabs/projects.md _data/work.yml],
  '/writing/' => %w[_tabs/writing.md _posts]
}.freeze

Jekyll::Hooks.register :site, :pre_render do |site|
  dates = ->(*paths, follow: false) { Open3.capture2('git', 'log', *(follow ? ['--follow'] : []), '--format=%ad', '--date=iso', '--', *paths, chdir: site.source).first.lines.map(&:strip) }

  (site.pages + site.collections['tabs'].docs).each do |page|
    page.data['sitemap'] = false if page.url.start_with?('/tags/', '/categories/')

    if page.url.start_with?('/projects/') && page.url != '/projects/'
      seen = dates.call(page.path, follow: true)
      page.data['date'] = seen.last || site.time
      page.data['last_modified_at'] = seen.first
    elsif LISTS.key?(page.url)
      page.data['last_modified_at'] = dates.call(*LISTS[page.url]).first
    elsif page.url == '/about/'
      page.data['last_modified_at'] = dates.call('_tabs/about.md').first
    end
  end
end
