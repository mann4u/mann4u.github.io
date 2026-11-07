type PostModule = {
  frontmatter: {
    title: string;
    description: string;
    pubDate: string;
    category: string;
  };
  url: string;
};

const modules = import.meta.glob<PostModule>('../pages/posts/*.md', { eager: true });

export const posts = Object.values(modules)
  .map(({ frontmatter, url }) => ({ ...frontmatter, url }))
  .sort((a, b) => b.pubDate.localeCompare(a.pubDate));

