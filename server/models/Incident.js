const mongoose=require('mongoose');
const comment=new mongoose.Schema({author:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},body:{type:String,required:true},createdAt:{type:Date,default:Date.now}});
const schema=new mongoose.Schema({title:{type:String,required:true,trim:true},description:{type:String,required:true},service:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true},severity:{type:String,enum:['Critical','High','Medium','Low'],required:true},status:{type:String,enum:['Open','Investigating','Identified','Resolved','Closed'],default:'Open'},assignedTo:{type:mongoose.Schema.Types.ObjectId,ref:'User'},rootCause:String,resolutionNotes:String,comments:[comment],resolvedAt:Date},{timestamps:true});
schema.index({severity:1,status:1,createdAt:-1});
module.exports=mongoose.model('Incident',schema);
