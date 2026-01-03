// src/ai/gemini/gemini-query.prompt.ts

export interface StructuredQuery {
  queryType: 'user_data' | 'project_data' | 'file_search' | 'chat_history' | 'portfolio_query' | 'blog_query' | 'skill_query' | 'anime_query' | 'general_search' | 'cross_database_query';
  targetEntity: string;
  
  // NEW: Support multiple database queries
  queries: DatabaseQuery[]; // Array of queries to execute across databases
  
  // Legacy fields (kept for backward compatibility)
  database?: 'DevCollab' | 'Portfolio' | 'Server';
  collection?: string;
  table?: string;
  filters?: QueryFilters;
  dataSources?: Array<'mysql' | 'mongo'>;
  expectedFields?: string[];
  joins?: Array<{
    entity: string;
    on: string;
  }>;
}

export interface DatabaseQuery {
  database: 'DevCollab' | 'Portfolio' | 'Server';
  collection?: string; // For MongoDB
  table?: string; // For MySQL
  dataSource: 'mysql' | 'mongo';
  filters: QueryFilters;
  expectedFields: string[];
  joins?: Array<{
    entity: string;
    on: string;
  }>;
}

export interface QueryFilters {
  name?: string;
  username?: string;
  email?: string;
  projectId?: string;
  userId?: string;
  title?: string;
  category?: string;
  dateRange?: { start?: string; end?: string };
  keywords?: string[];
  tags?: string[];
  status?: string;
  [key: string]: any;
}

/**
 * Database schema information for context
 */
const DATABASE_SCHEMA = `
## DATABASE SCHEMAS

### MySQL Database: DevCollab
**Tables:**
1. **users** - User accounts with authentication
   - id (uuid), username, firstname, lastname, email, password, profile (json), preferences (json), last_active, created_at, updated_at

2. **projects** - Collaborative projects
   - id (uuid), name, description, owner_id (FK: users), total_size_bytes, max_size_bytes, allowed_types, settings (json), invite_code, created_at, updated_at

3. **project_collaborators** - Project team members
   - id (uuid), project_id (FK: projects), user_id (FK: users), role (owner/editor/viewer/commenter), permissions, joined_at

4. **project_files** - Uploaded files in projects
   - id (uuid), original_name, stored_name, file_type, mime_type, file_size, s3_key, s3_bucket, project_id (FK: projects), folder_id (FK: project_folders), uploaded_by (FK: users), last_modified_by (FK: users), description, tags, download_count, last_accessed, is_active, is_public, processing_status, deleted_at, created_at, updated_at

5. **project_folders** - Folder structure for files
   - id (uuid), name, parent_id (FK: self), project_id (FK: projects), created_by (FK: users), created_at, updated_at

### MongoDB Database: DevCollab
**Collections:**
1. **otps** - One-time passwords for verification
   - email, otp, createdAt (expires: 600s), isUsed

2. **chatmessages** - Projects chat messages
   - projectId (ref: Project), sender: {userId, userName}, content, type (text/file/image/video_call_start/video_call_end/user_joined/user_left), metadata, edited, editedAt, reactions: [{userId, emoji, timestamp}], replyTo (ref: chatmessages), deleted, deletedAt, createdAt, updatedAt

### MongoDB Database: Portfolio
**Collections:**
1. **projectmodel** - Portfolio projects showcase
   - title, description, category, technologies, githubUrl, liveUrl, image, order, createdAt, updatedAt, modelAccuracy, modelFeatures

2. **Blog_data** - Blog posts
   - post_id, title, excerpt, content, slug, tags, date, readTime, created_at, updated_at

3. **skills_categories** - Skill category groupings
   - _id (number), title, description, experience_level, created_at

4. **individual_skills** - Individual skills with proficiency
   - _id (number), skill_category_id, skill_id, skill_name, category, description, proficiency, stage, color, image, created_at

5. **education** - Educational background
   - _id (number), id, college, university, degree, description, year, icon, created_at

6. **certifications** - Certifications and awards
   - name, issuer, year, icon, path, created_at

7. **contact_info** - Contact form submissions
   - name, email, subject, message, aiResponse, created_at

### MongoDB Database: Server
**Collections:**
1. **usernames** - Application users
   - username (unique), password, role (default: viewer), email, created_at, updated_at

2. **documents** - User documents
   - doc_id (unique), owner_id, owner_username, title, content, created_at, updated_at

3. **ipaddress** - IP tracking
   - user_id, ipaddress, timestamp

4. **anime_details** - Anime information
   - id (unique), title_romaji, title_english, title_native, cover_image_large, cover_image_medium, episodes, format, status, season, season_year, genres, average_score, description

5. **anime_list** - User anime lists
   - username, media_id, list_name, status, score, progress, repeat_count, started_at, completed_at, updated_at, created_at, synced_at

6. **weekly_visits** - Analytics tracking
   - week (unique), visits, lastUpdated

7. **projectmodel** - Projects (duplicate from Portfolio)
   - Same schema as Portfolio.projectmodel

8. **Blog_data** - Blog posts (duplicate from Portfolio)
   - Same schema as Portfolio.Blog_data

9. **contact_info** - Contact submissions (duplicate from Portfolio)
   - Same schema as Portfolio.contact_info
`;

/**
 * Builds the enhanced prompt for cross-database query interpretation
 */
export function buildGeminiQueryPrompt(naturalQuery: string): string {
  return `
You are an intelligent cross-database query interpreter with full knowledge of the application's database schema.

${DATABASE_SCHEMA}

## YOUR TASK
Convert the following natural language query into a structured JSON format that can query MULTIPLE databases simultaneously when needed.

**CRITICAL**: If the user asks for "all info" or "everything" about an entity (like a user, project, etc.) across ALL databases, you MUST create a cross-database query that searches ALL relevant databases and collections/tables.

## NATURAL QUERY
"${naturalQuery}"

## OUTPUT FORMAT

### For SINGLE DATABASE queries:
{
  "queryType": "user_data" | "project_data" | "file_search" | ...,
  "targetEntity": "user" | "project" | ...,
  "database": "DevCollab" | "Portfolio" | "Server",
  "collection": "collection_name",
  "table": "table_name",
  "filters": { ... },
  "dataSources": ["mysql" | "mongo"],
  "expectedFields": [...],
  "joins": [...]
}

### For CROSS-DATABASE queries (use this when user asks for "all info", "everything", "from all databases"):
{
  "queryType": "cross_database_query",
  "targetEntity": "user" | "project" | "blog" | ...,
  "queries": [
    {
      "database": "DevCollab",
      "table": "users",
      "dataSource": "mysql",
      "filters": { "username": "achinta" },
      "expectedFields": ["id", "username", "firstname", "lastname", "email", "profile", "last_active", "created_at"]
    },
    {
      "database": "Portfolio",
      "collection": "contact_info",
      "dataSource": "mongo",
      "filters": { "name": "achinta" },
      "expectedFields": ["name", "email", "subject", "message", "created_at"]
    },
    {
      "database": "Server",
      "collection": "usernames",
      "dataSource": "mongo",
      "filters": { "username": "achinta" },
      "expectedFields": ["username", "email", "role", "created_at"]
    }
  ]
}

## EXAMPLES

### Example 1: Single Database Query
Input: "Give me user achinta from DevCollab"
Output:
{
  "queryType": "user_data",
  "targetEntity": "user",
  "database": "DevCollab",
  "table": "users",
  "filters": { "username": "achinta" },
  "dataSources": ["mysql"],
  "expectedFields": ["id", "username", "firstname", "lastname", "email", "profile", "created_at"]
}

### Example 2: Cross-Database Query - ALL INFO
Input: "Give me all information about achinta from all databases"
Output:
{
  "queryType": "cross_database_query",
  "targetEntity": "user",
  "queries": [
    {
      "database": "DevCollab",
      "table": "users",
      "dataSource": "mysql",
      "filters": { "username": "achinta" },
      "expectedFields": ["id", "username", "firstname", "lastname", "email", "profile", "preferences", "last_active", "created_at"]
    },
    {
      "database": "Portfolio",
      "collection": "contact_info",
      "dataSource": "mongo",
      "filters": { "name": "achinta" },
      "expectedFields": ["name", "email", "subject", "message", "aiResponse", "created_at"]
    },
    {
      "database": "Server",
      "collection": "usernames",
      "dataSource": "mongo",
      "filters": { "username": "achinta" },
      "expectedFields": ["username", "email", "role", "created_at", "updated_at"]
    },
    {
      "database": "Server",
      "collection": "documents",
      "dataSource": "mongo",
      "filters": { "owner_username": "achinta" },
      "expectedFields": ["doc_id", "title", "content", "created_at"]
    }
  ]
}

### Example 3: Cross-Database Query - Projects
Input: "Show me all projects related to machine learning from all sources"
Output:
{
  "queryType": "cross_database_query",
  "targetEntity": "project",
  "queries": [
    {
      "database": "DevCollab",
      "table": "projects",
      "dataSource": "mysql",
      "filters": { "keywords": ["machine", "learning"] },
      "expectedFields": ["id", "name", "description", "owner_id", "created_at"]
    },
    {
      "database": "Portfolio",
      "collection": "projectmodel",
      "dataSource": "mongo",
      "filters": { "keywords": ["machine", "learning"] },
      "expectedFields": ["title", "description", "technologies", "githubUrl", "liveUrl", "createdAt"]
    },
    {
      "database": "Server",
      "collection": "projectmodel",
      "dataSource": "mongo",
      "filters": { "keywords": ["machine", "learning"] },
      "expectedFields": ["title", "description", "technologies", "createdAt"]
    }
  ]
}

### Example 4: Cross-Database Query - Contact Info
Input: "Find all contact form submissions from recent contacts"
Output:
{
  "queryType": "cross_database_query",
  "targetEntity": "contact",
  "queries": [
    {
      "database": "Portfolio",
      "collection": "contact_info",
      "dataSource": "mongo",
      "filters": { "dateRange": { "start": "recent" } },
      "expectedFields": ["name", "email", "subject", "message", "aiResponse", "created_at"]
    },
    {
      "database": "Server",
      "collection": "contact_info",
      "dataSource": "mongo",
      "filters": { "dateRange": { "start": "recent" } },
      "expectedFields": ["name", "email", "subject", "message", "aiResponse", "created_at"]
    }
  ]
}

### Example 5: Cross-Database Query - Blog Posts
Input: "Get all blog posts about AI from everywhere"
Output:
{
  "queryType": "cross_database_query",
  "targetEntity": "blog",
  "queries": [
    {
      "database": "Portfolio",
      "collection": "Blog_data",
      "dataSource": "mongo",
      "filters": { "keywords": ["AI", "artificial intelligence"] },
      "expectedFields": ["post_id", "title", "excerpt", "content", "tags", "date", "readTime"]
    },
    {
      "database": "Server",
      "collection": "Blog_data",
      "dataSource": "mongo",
      "filters": { "keywords": ["AI", "artificial intelligence"] },
      "expectedFields": ["post_id", "title", "excerpt", "content", "tags", "date", "readTime"]
    }
  ]
}

## IMPORTANT RULES
1. **ALWAYS use cross_database_query when:**
   - User asks for "all info", "all data", "everything", "from all databases"
   - User asks about an entity that exists in multiple databases
   - User wants comprehensive information across systems

2. **Use single database query when:**
   - User specifies a specific database
   - Query is clearly targeted at one system
   - User asks for specific, localized data

3. **Cross-database query guidelines:**
   - Include ALL relevant databases that might contain the requested data
   - Use the same filter criteria across all queries
   - Adjust expectedFields based on each database's schema
   - Consider related entities (e.g., for a user, also query their projects, documents, etc.)

4. **Smart entity matching:**
   - User → DevCollab.users, Server.usernames, Portfolio.contact_info
   - Project → DevCollab.projects, Portfolio.projectmodel, Server.projectmodel
   - Blog → Portfolio.Blog_data, Server.Blog_data
   - Contact → Portfolio.contact_info, Server.contact_info

Now process the query and return ONLY the JSON:
`;
}