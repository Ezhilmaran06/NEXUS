const mongoose=require('mongoose');
const schema=new mongoose.Schema({service:{type:mongoose.Schema.Types.ObjectId,ref:'Service',required:true},cpu:{type:Number,min:0,max:100},memory:{type:Number,min:0,max:100},responseTime:Number,requestCount:Number,errorRate:{type:Number,min:0,max:100},uptime:{type:Number,min:0,max:100},simulated:{type:Boolean,default:true},timestamp:{type:Date,default:Date.now}},{timestamps:false});
schema.index({service:1,timestamp:-1});
module.exports=mongoose.model('Metric',schema);
